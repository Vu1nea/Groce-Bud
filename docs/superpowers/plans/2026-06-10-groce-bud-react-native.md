# Groce-Bud: React Native App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Groce-Bud mobile app — a three-tab Expo app showing a meal planning calendar, a merged grocery list with checkboxes, and a recipe browser — reading all data from Supabase.

**Architecture:** Expo managed workflow (iOS + Android from one codebase). Data fetched directly from Supabase via the JS client; no extra API layer. Grocery list is computed client-side by merging ingredients from all upcoming meal plans. Checkbox state is stored in AsyncStorage on the device.

**Tech Stack:** React Native, Expo (managed), **TypeScript throughout** (all files are `.ts`/`.tsx`, strict mode enabled), `@supabase/supabase-js`, NativeWind (Tailwind CSS styling), `react-native-calendars`, `@react-native-async-storage/async-storage`, `@react-navigation/bottom-tabs`, Jest + React Native Testing Library

**Styling:** NativeWind — Tailwind CSS utility classes for React Native. Enables fast, flexible styling without being locked into a component library's design opinions. This matters because detailed UX/UI design is deferred to a later session using the **impeccable** AI skill — NativeWind makes it easy to restyle components quickly once that design work is done.

**Prerequisite:** Phase 1 (Supabase) must be complete. You need the Supabase project URL and anon key before starting Task 2. Phase 2 (Chrome Extension) should have at least one recipe saved so the app has real data to display.

---

## File Map

```
mobile/
  app.json                              (Expo config)
  tailwind.config.js                    (NativeWind / Tailwind config — primary color: #16a34a)
  babel.config.js                       (includes nativewind/babel plugin)
  nativewind-env.d.ts                   (TypeScript className prop declaration)
  App.tsx                               (root — NavigationContainer + Tab.Navigator)
  src/
    config/
      supabase.ts                       (Supabase client + USER_ID constant)
    types/
      database.types.ts                 (auto-generated from Supabase schema — do not edit manually)
      index.ts                          (IngredientCategory union, nested relation types, GroceryItem)
    lib/
      groceryList.ts                    (mergeIngredients + groupByCategory — pure functions)
      groceryList.test.ts               (Jest tests)
    hooks/
      useRecipes.ts                     (fetch all recipes with ingredients)
      useMealPlans.ts                   (fetch upcoming meal plans, add, remove)
    screens/
      CalendarScreen.tsx                (monthly calendar + day detail + add-meal modal)
      GroceryListScreen.tsx             (merged ingredient list with checkboxes)
      RecipesScreen.tsx                 (recipe list)
      RecipeDetailScreen.tsx            (single recipe view)
    components/
      RecipeCard.tsx                    (recipe list item)
      GroceryItem.tsx                   (single grocery row with checkbox)
      MealPlanModal.tsx                 (modal for picking a recipe to assign to a day)
```

---

### Task 1: Initialize the Expo project and install dependencies

**Files:**
- Create: `mobile/` directory (via Expo CLI)

- [ ] **Step 1: Install the Expo CLI**

  ```bash
  npm install -g expo-cli
  ```

- [ ] **Step 2: Create the Expo project**

  From the `Groce-Bud/` root:

  ```bash
  npx create-expo-app mobile --template blank-typescript
  cd mobile
  ```

- [ ] **Step 3: Install all dependencies**

  ```bash
  npx expo install @supabase/supabase-js @react-native-async-storage/async-storage
  npx expo install react-native-url-polyfill
  npm install @react-navigation/native @react-navigation/bottom-tabs
  npx expo install react-native-screens react-native-safe-area-context
  npm install react-native-calendars
  npx expo install expo-linking
  npm install --save-dev @testing-library/react-native @types/jest jest-expo
  npm install nativewind
  npm install --save-dev tailwindcss
  ```

- [ ] **Step 3a: Configure NativeWind**

  Initialize Tailwind config:
  ```bash
  npx tailwindcss init
  ```

  Update `tailwind.config.js`:
  ```javascript
  /** @type {import('tailwindcss').Config} */
  module.exports = {
    content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
    theme: {
      extend: {
        colors: {
          primary: "#16a34a",
        },
      },
    },
    plugins: [],
  };
  ```

  Update `babel.config.js` to add the NativeWind plugin:
  ```javascript
  module.exports = function (api) {
    api.cache(true);
    return {
      presets: ["babel-preset-expo"],
      plugins: ["nativewind/babel"],
    };
  };
  ```

  Add a type declaration so TypeScript recognises the `className` prop. Create `mobile/nativewind-env.d.ts`:
  ```typescript
  /// <reference types="nativewind/types" />
  ```

- [ ] **Step 4: Configure Jest in package.json**

  Open `mobile/package.json` and add/merge:

  ```json
  {
    "scripts": {
      "test": "jest"
    },
    "jest": {
      "preset": "jest-expo",
      "transformIgnorePatterns": [
        "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)"
      ]
    }
  }
  ```

- [ ] **Step 5: Verify the app starts**

  ```bash
  npx expo start
  ```
  Press `i` for iOS simulator or `a` for Android emulator. Confirm the default Expo screen appears.

- [ ] **Step 6: Commit**

  ```bash
  git add mobile/
  git commit -m "feat: initialize expo project with dependencies"
  ```

---

### Task 2: Set up Supabase client and shared types

**Files:**
- Create: `mobile/src/types/database.types.ts` (generated)
- Create: `mobile/src/config/supabase.ts`
- Create: `mobile/src/types/index.ts`

- [ ] **Step 1: Generate TypeScript types from your Supabase schema**

  From the `Groce-Bud/` root (where `supabase/` lives):

  ```bash
  supabase gen types typescript --project-id YOUR_PROJECT_REF > mobile/src/types/database.types.ts
  ```

  This creates a `Database` type that mirrors every table in your schema. Re-run this command any time the schema changes. Do not edit `database.types.ts` manually.

- [ ] **Step 2: Write the Supabase client config**

  Create `mobile/src/config/supabase.ts`. Replace `YOUR_PROJECT_REF` and `YOUR_ANON_KEY` with the values from your Supabase dashboard (Settings → API):

  ```typescript
  import "react-native-url-polyfill/auto";
  import { createClient } from "@supabase/supabase-js";
  import AsyncStorage from "@react-native-async-storage/async-storage";
  import type { Database } from "../types/database.types";

  const SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co";
  const SUPABASE_ANON_KEY = "YOUR_ANON_KEY";

  export const USER_ID = "00000000-0000-0000-0000-000000000001";

  export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  ```

  Passing `Database` to `createClient` gives you full type safety on every query — column names, return shapes, and insert payloads are all checked at compile time.

- [ ] **Step 3: Write the shared types**

  Create `mobile/src/types/index.ts`. This file only defines what Supabase cannot generate: the `IngredientCategory` union (Supabase types `CHECK` constraint columns as `string`), composite types with nested relations, and `GroceryItem` which is app-only.

  ```typescript
  import type { Database } from "./database.types";

  // Base row types extracted from the generated schema
  type RecipeRow = Database["public"]["Tables"]["recipes"]["Row"];
  type IngredientRow = Database["public"]["Tables"]["ingredients"]["Row"];
  type MealPlanRow = Database["public"]["Tables"]["meal_plans"]["Row"];

  // Supabase generates category as `string` — narrow it here
  export type IngredientCategory =
    | "produce"
    | "dairy"
    | "meat"
    | "pantry"
    | "spices"
    | "other";

  // Override category with the narrowed union type
  export type Ingredient = Omit<IngredientRow, "category"> & {
    category: IngredientCategory;
  };

  // Composite types with nested relations (not in generated types)
  export type Recipe = RecipeRow & {
    ingredients: Ingredient[];
  };

  export type MealPlan = MealPlanRow & {
    recipes: Recipe;
  };

  // App-only type — not a DB table
  export interface GroceryItem {
    name: string;
    quantity: string;
    unit: string;
    category: IngredientCategory;
  }
  ```

- [ ] **Step 4: Commit**

  ```bash
  git add mobile/src/
  git commit -m "feat: add supabase client with generated types"
  ```

---

### Task 3: Write the grocery list merging logic (TDD)

**Files:**
- Create: `mobile/src/lib/groceryList.test.ts`
- Create: `mobile/src/lib/groceryList.ts`

- [ ] **Step 1: Write the failing tests**

  Create `mobile/src/lib/groceryList.test.ts`:

  ```typescript
  import { mergeIngredients, groupByCategory } from "./groceryList";
  import type { Ingredient, GroceryItem } from "../types";

  function makeIngredient(
    overrides: Partial<Ingredient> & { name: string }
  ): Ingredient {
    return {
      id: "id-1",
      recipe_id: "r-1",
      quantity: "1",
      unit: "",
      category: "produce",
      ...overrides,
    };
  }

  describe("mergeIngredients", () => {
    it("returns items unchanged when there are no duplicates", () => {
      const result = mergeIngredients([
        makeIngredient({ name: "garlic", quantity: "2", unit: "cloves" }),
        makeIngredient({ name: "eggs", quantity: "3", unit: "", category: "dairy" }),
      ]);
      expect(result).toHaveLength(2);
    });

    it("merges duplicate ingredients with numeric quantities and matching units", () => {
      const result = mergeIngredients([
        makeIngredient({ name: "garlic", quantity: "2", unit: "cloves" }),
        makeIngredient({ name: "garlic", quantity: "3", unit: "cloves", id: "id-2" }),
      ]);
      expect(result).toHaveLength(1);
      expect(result[0].quantity).toBe("5");
    });

    it("does not merge ingredients with different units", () => {
      const result = mergeIngredients([
        makeIngredient({ name: "flour", quantity: "200", unit: "g", category: "pantry" }),
        makeIngredient({ name: "flour", quantity: "1", unit: "cup", category: "pantry", id: "id-2" }),
      ]);
      expect(result).toHaveLength(2);
    });

    it("keeps 'to taste' quantity when the other is numeric", () => {
      const result = mergeIngredients([
        makeIngredient({ name: "salt", quantity: "to taste", unit: "", category: "spices" }),
        makeIngredient({ name: "salt", quantity: "1", unit: "", category: "spices", id: "id-2" }),
      ]);
      expect(result).toHaveLength(1);
      expect(result[0].quantity).toBe("to taste");
    });

    it("is case-insensitive for ingredient names", () => {
      const result = mergeIngredients([
        makeIngredient({ name: "Garlic", quantity: "2", unit: "cloves" }),
        makeIngredient({ name: "garlic", quantity: "1", unit: "cloves", id: "id-2" }),
      ]);
      expect(result).toHaveLength(1);
      expect(result[0].quantity).toBe("3");
    });

    it("returns an empty array for empty input", () => {
      expect(mergeIngredients([])).toEqual([]);
    });
  });

  describe("groupByCategory", () => {
    it("groups items by category", () => {
      const items: GroceryItem[] = [
        { name: "garlic", quantity: "2", unit: "cloves", category: "produce" },
        { name: "eggs", quantity: "3", unit: "", category: "dairy" },
        { name: "olive oil", quantity: "2", unit: "tbsp", category: "pantry" },
      ];
      const result = groupByCategory(items);
      expect(result.produce).toHaveLength(1);
      expect(result.dairy).toHaveLength(1);
      expect(result.pantry).toHaveLength(1);
      expect(result.meat).toHaveLength(0);
    });

    it("returns all category keys even when empty", () => {
      const result = groupByCategory([]);
      const keys = Object.keys(result);
      expect(keys).toContain("produce");
      expect(keys).toContain("dairy");
      expect(keys).toContain("meat");
      expect(keys).toContain("pantry");
      expect(keys).toContain("spices");
      expect(keys).toContain("other");
    });
  });
  ```

- [ ] **Step 2: Run tests to confirm they fail**

  From `mobile/`:
  ```bash
  npm test
  ```
  Expected: `Cannot find module './groceryList'`

- [ ] **Step 3: Write the groceryList implementation**

  Create `mobile/src/lib/groceryList.ts`:

  ```typescript
  import type { Ingredient, GroceryItem, IngredientCategory } from "../types";

  export const CATEGORIES: IngredientCategory[] = [
    "produce",
    "dairy",
    "meat",
    "pantry",
    "spices",
    "other",
  ];

  function tryParseFloat(s: string): number | null {
    const n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  export function mergeIngredients(ingredients: Ingredient[]): GroceryItem[] {
    const map = new Map<string, GroceryItem>();

    for (const ing of ingredients) {
      const key = `${ing.name.toLowerCase().trim()}|${ing.unit.toLowerCase().trim()}`;
      const existing = map.get(key);

      if (!existing) {
        map.set(key, {
          name: ing.name.toLowerCase().trim(),
          quantity: ing.quantity,
          unit: ing.unit,
          category: ing.category,
        });
      } else {
        const existingNum = tryParseFloat(existing.quantity);
        const newNum = tryParseFloat(ing.quantity);
        if (existingNum !== null && newNum !== null) {
          map.set(key, {
            ...existing,
            quantity: String(existingNum + newNum),
          });
        }
        // If either quantity is non-numeric (e.g. "to taste"), keep existing as-is
      }
    }

    return Array.from(map.values());
  }

  export function groupByCategory(
    items: GroceryItem[]
  ): Record<IngredientCategory, GroceryItem[]> {
    const result = {} as Record<IngredientCategory, GroceryItem[]>;
    CATEGORIES.forEach((c) => (result[c] = []));
    items.forEach((item) => result[item.category].push(item));
    return result;
  }
  ```

- [ ] **Step 4: Run tests to confirm they pass**

  ```bash
  npm test
  ```
  Expected: `8 passed | 0 failed`

- [ ] **Step 5: Commit**

  ```bash
  git add mobile/src/lib/
  git commit -m "feat: add grocery list merge logic with tests"
  ```

---

### Task 4: Write the data hooks

**Files:**
- Create: `mobile/src/hooks/useRecipes.ts`
- Create: `mobile/src/hooks/useMealPlans.ts`

- [ ] **Step 1: Write useRecipes**

  Create `mobile/src/hooks/useRecipes.ts`:

  ```typescript
  import { useState, useCallback } from "react";
  import { useFocusEffect } from "@react-navigation/native";
  import { supabase, USER_ID } from "../config/supabase";
  import type { Recipe } from "../types";

  export function useRecipes() {
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchRecipes = useCallback(async () => {
      setLoading(true);
      const { data, error: err } = await supabase
        .from("recipes")
        .select("*, ingredients(*)")
        .eq("user_id", USER_ID)
        .order("created_at", { ascending: false });

      if (err) setError(err.message);
      else setRecipes((data as Recipe[]) ?? []);
      setLoading(false);
    }, []);

    useFocusEffect(fetchRecipes);

    return { recipes, loading, error, refetch: fetchRecipes };
  }
  ```

- [ ] **Step 2: Write useMealPlans**

  Create `mobile/src/hooks/useMealPlans.ts`:

  ```typescript
  import { useState, useCallback } from "react";
  import { useFocusEffect } from "@react-navigation/native";
  import { supabase, USER_ID } from "../config/supabase";
  import type { MealPlan } from "../types";

  export function useMealPlans() {
    const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchMealPlans = useCallback(async () => {
      setLoading(true);
      const today = new Date().toISOString().split("T")[0];
      const { data } = await supabase
        .from("meal_plans")
        .select("*, recipes(*, ingredients(*))")
        .eq("user_id", USER_ID)
        .gte("planned_date", today)
        .order("planned_date");
      setMealPlans((data as MealPlan[]) ?? []);
      setLoading(false);
    }, []);

    useFocusEffect(fetchMealPlans);

    const addMealPlan = useCallback(
      async (recipeId: string, plannedDate: string) => {
        await supabase.from("meal_plans").insert({
          user_id: USER_ID,
          recipe_id: recipeId,
          planned_date: plannedDate,
        });
        await fetchMealPlans();
      },
      [fetchMealPlans]
    );

    const removeMealPlan = useCallback(
      async (id: string) => {
        await supabase.from("meal_plans").delete().eq("id", id);
        await fetchMealPlans();
      },
      [fetchMealPlans]
    );

    return { mealPlans, loading, refetch: fetchMealPlans, addMealPlan, removeMealPlan };
  }
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add mobile/src/hooks/
  git commit -m "feat: add useRecipes and useMealPlans hooks"
  ```

---

### Task 5: Set up tab navigation and root App

**Files:**
- Modify: `mobile/App.tsx`

- [ ] **Step 1: Rewrite App.tsx with tab navigator**

  Replace the contents of `mobile/App.tsx`:

  ```typescript
  import "react-native-url-polyfill/auto";
  import React from "react";
  import { NavigationContainer } from "@react-navigation/native";
  import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
  import { Text } from "react-native";
  import CalendarScreen from "./src/screens/CalendarScreen";
  import GroceryListScreen from "./src/screens/GroceryListScreen";
  import RecipesScreen from "./src/screens/RecipesScreen";

  const Tab = createBottomTabNavigator();

  export default function App() {
    return (
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={{
            tabBarActiveTintColor: "#16a34a",
            headerShown: true,
          }}
        >
          <Tab.Screen
            name="Calendar"
            component={CalendarScreen}
            options={{ tabBarIcon: () => <Text>📅</Text> }}
          />
          <Tab.Screen
            name="Grocery List"
            component={GroceryListScreen}
            options={{ tabBarIcon: () => <Text>🛒</Text> }}
          />
          <Tab.Screen
            name="Recipes"
            component={RecipesScreen}
            options={{ tabBarIcon: () => <Text>📖</Text> }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    );
  }
  ```

  Note: placeholder screen components are created in the next tasks. The app won't compile until Tasks 6–8 are done.

- [ ] **Step 2: Commit**

  ```bash
  git add mobile/App.tsx
  git commit -m "feat: add tab navigator shell"
  ```

---

### Task 6: Build the Recipes screen and RecipeDetail screen

**Files:**
- Create: `mobile/src/components/RecipeCard.tsx`
- Create: `mobile/src/screens/RecipesScreen.tsx`
- Create: `mobile/src/screens/RecipeDetailScreen.tsx`

- [ ] **Step 1: Write RecipeCard component**

  Create `mobile/src/components/RecipeCard.tsx`:

  ```typescript
  import React from "react";
  import { TouchableOpacity, Text, StyleSheet, View } from "react-native";
  import type { Recipe } from "../types";

  interface Props {
    recipe: Recipe;
    onPress: () => void;
  }

  export default function RecipeCard({ recipe, onPress }: Props) {
    return (
      <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
        <Text style={styles.title} numberOfLines={2}>{recipe.title}</Text>
        <Text style={styles.channel}>{recipe.channel}</Text>
        <Text style={styles.count}>
          {recipe.ingredients?.length ?? 0} ingredients
        </Text>
      </TouchableOpacity>
    );
  }

  const styles = StyleSheet.create({
    card: {
      backgroundColor: "#fff",
      borderRadius: 12,
      padding: 16,
      marginHorizontal: 16,
      marginVertical: 6,
      shadowColor: "#000",
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    title: { fontSize: 15, fontWeight: "700", color: "#111", marginBottom: 4 },
    channel: { fontSize: 13, color: "#6b7280", marginBottom: 4 },
    count: { fontSize: 12, color: "#9ca3af" },
  });
  ```

- [ ] **Step 2: Write RecipesScreen**

  Create `mobile/src/screens/RecipesScreen.tsx`:

  ```typescript
  import React from "react";
  import {
    View,
    FlatList,
    Text,
    ActivityIndicator,
    StyleSheet,
  } from "react-native";
  import { useNavigation } from "@react-navigation/native";
  import { useRecipes } from "../hooks/useRecipes";
  import RecipeCard from "../components/RecipeCard";
  import type { Recipe } from "../types";

  export default function RecipesScreen() {
    const { recipes, loading } = useRecipes();
    const navigation = useNavigation<any>();

    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#16a34a" />
        </View>
      );
    }

    if (recipes.length === 0) {
      return (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
            No recipes yet. Use the Chrome extension to save one from YouTube!
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }: { item: Recipe }) => (
          <RecipeCard
            recipe={item}
            onPress={() =>
              navigation.navigate("RecipeDetail", { recipe: item })
            }
          />
        )}
      />
    );
  }

  const styles = StyleSheet.create({
    list: { paddingVertical: 8 },
    centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
    emptyText: { textAlign: "center", color: "#6b7280", fontSize: 15, lineHeight: 22 },
  });
  ```

- [ ] **Step 3: Write RecipeDetailScreen**

  Create `mobile/src/screens/RecipeDetailScreen.tsx`:

  ```typescript
  import React from "react";
  import {
    ScrollView,
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
  } from "react-native";
  import * as Linking from "expo-linking";
  import type { Recipe } from "../types";
  import { CATEGORIES } from "../lib/groceryList";

  interface Props {
    route: { params: { recipe: Recipe } };
  }

  export default function RecipeDetailScreen({ route }: Props) {
    const { recipe } = route.params;

    const grouped: Record<string, typeof recipe.ingredients> = {};
    CATEGORIES.forEach((c) => (grouped[c] = []));
    recipe.ingredients.forEach((ing) => {
      const cat = CATEGORIES.includes(ing.category as any) ? ing.category : "other";
      grouped[cat].push(ing);
    });

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>{recipe.title}</Text>
        <Text style={styles.channel}>{recipe.channel}</Text>

        <TouchableOpacity
          style={styles.youtubeBtn}
          onPress={() => Linking.openURL(recipe.source_url)}
        >
          <Text style={styles.youtubeBtnText}>Watch on YouTube</Text>
        </TouchableOpacity>

        <Text style={styles.sectionHeader}>Ingredients</Text>
        {CATEGORIES.map((cat) => {
          if (grouped[cat].length === 0) return null;
          return (
            <View key={cat}>
              <Text style={styles.categoryLabel}>{cat}</Text>
              {grouped[cat].map((ing) => (
                <Text key={ing.id} style={styles.ingredient}>
                  {ing.quantity}
                  {ing.unit ? ` ${ing.unit}` : ""} {ing.name}
                </Text>
              ))}
            </View>
          );
        })}

        <Text style={styles.sectionHeader}>Instructions</Text>
        <Text style={styles.instructions}>{recipe.instructions}</Text>
      </ScrollView>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#fff" },
    content: { padding: 20, paddingBottom: 40 },
    title: { fontSize: 20, fontWeight: "800", color: "#111", marginBottom: 4 },
    channel: { fontSize: 14, color: "#6b7280", marginBottom: 16 },
    youtubeBtn: {
      backgroundColor: "#ef4444",
      borderRadius: 8,
      padding: 10,
      alignItems: "center",
      marginBottom: 24,
    },
    youtubeBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
    sectionHeader: { fontSize: 17, fontWeight: "700", color: "#111", marginTop: 20, marginBottom: 8 },
    categoryLabel: {
      fontSize: 11, fontWeight: "700", color: "#9ca3af",
      textTransform: "uppercase", letterSpacing: 0.8, marginTop: 10, marginBottom: 4,
    },
    ingredient: { fontSize: 14, color: "#374151", paddingVertical: 2 },
    instructions: { fontSize: 14, color: "#374151", lineHeight: 22 },
  });
  ```

- [ ] **Step 4: Register RecipeDetail in the navigator**

  Update `mobile/App.tsx` to add a Stack navigator inside the Recipes tab so RecipeDetail can be pushed:

  ```typescript
  import "react-native-url-polyfill/auto";
  import React from "react";
  import { NavigationContainer } from "@react-navigation/native";
  import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
  import { createNativeStackNavigator } from "@react-navigation/native-stack";
  import { Text } from "react-native";
  import CalendarScreen from "./src/screens/CalendarScreen";
  import GroceryListScreen from "./src/screens/GroceryListScreen";
  import RecipesScreen from "./src/screens/RecipesScreen";
  import RecipeDetailScreen from "./src/screens/RecipeDetailScreen";

  const Tab = createBottomTabNavigator();
  const RecipesStack = createNativeStackNavigator();

  function RecipesNavigator() {
    return (
      <RecipesStack.Navigator>
        <RecipesStack.Screen name="RecipesList" component={RecipesScreen} options={{ title: "Recipes" }} />
        <RecipesStack.Screen name="RecipeDetail" component={RecipeDetailScreen as any} options={({ route }: any) => ({ title: route.params?.recipe?.title ?? "Recipe" })} />
      </RecipesStack.Navigator>
    );
  }

  export default function App() {
    return (
      <NavigationContainer>
        <Tab.Navigator screenOptions={{ tabBarActiveTintColor: "#16a34a", headerShown: false }}>
          <Tab.Screen name="Calendar" component={CalendarScreen} options={{ tabBarIcon: () => <Text>📅</Text> }} />
          <Tab.Screen name="Grocery List" component={GroceryListScreen} options={{ tabBarIcon: () => <Text>🛒</Text> }} />
          <Tab.Screen name="Recipes" component={RecipesNavigator} options={{ tabBarIcon: () => <Text>📖</Text> }} />
        </Tab.Navigator>
      </NavigationContainer>
    );
  }
  ```

  Also install the native stack navigator:
  ```bash
  npm install @react-navigation/native-stack
  ```

- [ ] **Step 5: Commit**

  ```bash
  git add mobile/src/screens/RecipesScreen.tsx mobile/src/screens/RecipeDetailScreen.tsx mobile/src/components/RecipeCard.tsx mobile/App.tsx
  git commit -m "feat: add recipes screen and recipe detail screen"
  ```

---

### Task 7: Build the Grocery List screen

**Files:**
- Create: `mobile/src/components/GroceryItem.tsx`
- Create: `mobile/src/screens/GroceryListScreen.tsx`

- [ ] **Step 1: Write GroceryItem component**

  Create `mobile/src/components/GroceryItem.tsx`:

  ```typescript
  import React from "react";
  import { TouchableOpacity, Text, StyleSheet, View } from "react-native";
  import type { GroceryItem as GroceryItemType } from "../types";

  interface Props {
    item: GroceryItemType;
    checked: boolean;
    onToggle: () => void;
  }

  export default function GroceryItem({ item, checked, onToggle }: Props) {
    return (
      <TouchableOpacity style={styles.row} onPress={onToggle} activeOpacity={0.6}>
        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
          {checked && <Text style={styles.checkmark}>✓</Text>}
        </View>
        <Text style={[styles.label, checked && styles.labelChecked]}>
          {item.quantity}
          {item.unit ? ` ${item.unit}` : ""} {item.name}
        </Text>
      </TouchableOpacity>
    );
  }

  const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 16 },
    checkbox: {
      width: 22, height: 22, borderRadius: 6,
      borderWidth: 2, borderColor: "#d1d5db",
      marginRight: 12, alignItems: "center", justifyContent: "center",
    },
    checkboxChecked: { backgroundColor: "#16a34a", borderColor: "#16a34a" },
    checkmark: { color: "#fff", fontSize: 13, fontWeight: "700" },
    label: { fontSize: 15, color: "#111", flex: 1 },
    labelChecked: { color: "#9ca3af", textDecorationLine: "line-through" },
  });
  ```

- [ ] **Step 2: Write GroceryListScreen**

  Create `mobile/src/screens/GroceryListScreen.tsx`:

  ```typescript
  import React, { useState, useCallback, useEffect } from "react";
  import {
    View,
    SectionList,
    Text,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet,
    Alert,
  } from "react-native";
  import AsyncStorage from "@react-native-async-storage/async-storage";
  import { useMealPlans } from "../hooks/useMealPlans";
  import { mergeIngredients, groupByCategory, CATEGORIES } from "../lib/groceryList";
  import GroceryItem from "../components/GroceryItem";
  import type { GroceryItem as GroceryItemType } from "../types";

  const STORAGE_KEY = "groce_bud_checked_items";

  export default function GroceryListScreen() {
    const { mealPlans, loading } = useMealPlans();
    const [checkedKeys, setCheckedKeys] = useState<Set<string>>(new Set());

    useEffect(() => {
      AsyncStorage.getItem(STORAGE_KEY).then((val) => {
        if (val) setCheckedKeys(new Set(JSON.parse(val) as string[]));
      });
    }, []);

    const itemKey = (item: GroceryItemType) =>
      `${item.name}|${item.unit}`;

    const toggleItem = useCallback(async (item: GroceryItemType) => {
      const key = itemKey(item);
      setCheckedKeys((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
        return next;
      });
    }, []);

    const clearChecked = useCallback(() => {
      Alert.alert("Clear checked items?", "This will uncheck all items.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            setCheckedKeys(new Set());
            await AsyncStorage.removeItem(STORAGE_KEY);
          },
        },
      ]);
    }, []);

    const allIngredients = mealPlans.flatMap(
      (mp) => mp.recipes?.ingredients ?? []
    );
    const merged = mergeIngredients(allIngredients);
    const grouped = groupByCategory(merged);

    const sections = CATEGORIES.filter((cat) => grouped[cat].length > 0).map(
      (cat) => ({
        title: cat.charAt(0).toUpperCase() + cat.slice(1),
        data: grouped[cat],
      })
    );

    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#16a34a" />
        </View>
      );
    }

    if (sections.length === 0) {
      return (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
            No upcoming meals planned.{"\n"}Add recipes to your calendar to see your grocery list here.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        <SectionList
          sections={sections}
          keyExtractor={(item) => itemKey(item)}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionHeader}>{section.title}</Text>
          )}
          renderItem={({ item }) => (
            <GroceryItem
              item={item}
              checked={checkedKeys.has(itemKey(item))}
              onToggle={() => toggleItem(item)}
            />
          )}
          contentContainerStyle={styles.list}
        />
        {checkedKeys.size > 0 && (
          <TouchableOpacity style={styles.clearBtn} onPress={clearChecked}>
            <Text style={styles.clearBtnText}>
              Clear {checkedKeys.size} checked item{checkedKeys.size > 1 ? "s" : ""}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f9fafb" },
    list: { paddingBottom: 80 },
    centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
    emptyText: { textAlign: "center", color: "#6b7280", fontSize: 15, lineHeight: 22 },
    sectionHeader: {
      fontSize: 12, fontWeight: "700", color: "#6b7280",
      textTransform: "uppercase", letterSpacing: 0.8,
      backgroundColor: "#f9fafb", paddingHorizontal: 16,
      paddingTop: 16, paddingBottom: 4,
    },
    clearBtn: {
      position: "absolute", bottom: 24, left: 24, right: 24,
      backgroundColor: "#ef4444", borderRadius: 12,
      padding: 14, alignItems: "center",
    },
    clearBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add mobile/src/screens/GroceryListScreen.tsx mobile/src/components/GroceryItem.tsx
  git commit -m "feat: add grocery list screen with checkbox state"
  ```

---

### Task 8: Build the Calendar screen

**Files:**
- Create: `mobile/src/components/MealPlanModal.tsx`
- Create: `mobile/src/screens/CalendarScreen.tsx`

- [ ] **Step 1: Write MealPlanModal**

  Create `mobile/src/components/MealPlanModal.tsx`:

  ```typescript
  import React from "react";
  import {
    Modal,
    View,
    Text,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    SafeAreaView,
  } from "react-native";
  import type { Recipe } from "../types";

  interface Props {
    visible: boolean;
    recipes: Recipe[];
    onSelect: (recipe: Recipe) => void;
    onClose: () => void;
  }

  export default function MealPlanModal({ visible, recipes, onSelect, onClose }: Props) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Pick a Recipe</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.close}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={recipes}
            keyExtractor={(r) => r.id}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.item} onPress={() => onSelect(item)}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemChannel}>{item.channel}</Text>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#fff" },
    header: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      padding: 16, borderBottomWidth: 1, borderBottomColor: "#e5e7eb",
    },
    title: { fontSize: 17, fontWeight: "700" },
    close: { fontSize: 15, color: "#6b7280" },
    item: { padding: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
    itemTitle: { fontSize: 15, fontWeight: "600", color: "#111" },
    itemChannel: { fontSize: 13, color: "#6b7280", marginTop: 2 },
  });
  ```

- [ ] **Step 2: Write CalendarScreen**

  Create `mobile/src/screens/CalendarScreen.tsx`:

  ```typescript
  import React, { useState } from "react";
  import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
  } from "react-native";
  import { Calendar } from "react-native-calendars";
  import { useMealPlans } from "../hooks/useMealPlans";
  import { useRecipes } from "../hooks/useRecipes";
  import MealPlanModal from "../components/MealPlanModal";
  import type { Recipe } from "../types";

  export default function CalendarScreen() {
    const { mealPlans, loading, addMealPlan, removeMealPlan } = useMealPlans();
    const { recipes } = useRecipes();
    const [selectedDate, setSelectedDate] = useState(
      new Date().toISOString().split("T")[0]
    );
    const [modalVisible, setModalVisible] = useState(false);

    const baseDates = mealPlans.reduce<Record<string, { marked: boolean; dotColor: string }>>(
      (acc, mp) => {
        acc[mp.planned_date] = { marked: true, dotColor: "#16a34a" };
        return acc;
      },
      {}
    );

    const markedDates = {
      ...baseDates,
      [selectedDate]: {
        ...baseDates[selectedDate],
        selected: true,
        selectedColor: "#16a34a",
      },
    };

    const mealsForDay = mealPlans.filter((mp) => mp.planned_date === selectedDate);

    const handleSelectRecipe = async (recipe: Recipe) => {
      setModalVisible(false);
      await addMealPlan(recipe.id, selectedDate);
    };

    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#16a34a" />
        </View>
      );
    }

    return (
      <View style={styles.container}>
        <Calendar
          onDayPress={(day: { dateString: string }) => setSelectedDate(day.dateString)}
          markedDates={markedDates}
          theme={{
            selectedDayBackgroundColor: "#16a34a",
            todayTextColor: "#16a34a",
            dotColor: "#16a34a",
            selectedDotColor: "#fff",
          }}
        />

        <View style={styles.daySection}>
          <View style={styles.dayHeader}>
            <Text style={styles.dayTitle}>{selectedDate}</Text>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => setModalVisible(true)}
            >
              <Text style={styles.addBtnText}>+ Add Meal</Text>
            </TouchableOpacity>
          </View>

          {mealsForDay.length === 0 ? (
            <Text style={styles.noMeals}>No meals planned. Tap + Add Meal.</Text>
          ) : (
            <FlatList
              data={mealsForDay}
              keyExtractor={(mp) => mp.id}
              renderItem={({ item }) => (
                <View style={styles.mealRow}>
                  <Text style={styles.mealTitle} numberOfLines={1}>
                    {item.recipes?.title}
                  </Text>
                  <TouchableOpacity onPress={() => removeMealPlan(item.id)}>
                    <Text style={styles.removeBtn}>Remove</Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          )}
        </View>

        <MealPlanModal
          visible={modalVisible}
          recipes={recipes}
          onSelect={handleSelectRecipe}
          onClose={() => setModalVisible(false)}
        />
      </View>
    );
  }

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#fff" },
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    daySection: { flex: 1, padding: 16 },
    dayHeader: {
      flexDirection: "row", justifyContent: "space-between",
      alignItems: "center", marginBottom: 12,
    },
    dayTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
    addBtn: { backgroundColor: "#16a34a", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
    addBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
    noMeals: { color: "#9ca3af", fontSize: 14, marginTop: 8 },
    mealRow: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f3f4f6",
    },
    mealTitle: { fontSize: 15, color: "#111", flex: 1, marginRight: 8 },
    removeBtn: { fontSize: 13, color: "#ef4444" },
  });
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add mobile/src/screens/CalendarScreen.tsx mobile/src/components/MealPlanModal.tsx
  git commit -m "feat: add calendar screen with meal planning"
  ```

---

### Task 9: End-to-end verification on device

**Files:** None — verification only.

- [ ] **Step 1: Start the dev server**

  From `mobile/`:
  ```bash
  npx expo start
  ```

- [ ] **Step 2: Test the Recipes tab**

  - Confirm recipes saved via the Chrome extension appear in the list
  - Tap a recipe to open RecipeDetail
  - Confirm ingredients are grouped by category with quantities
  - Tap "Watch on YouTube" — confirm it opens the correct URL

- [ ] **Step 3: Test the Calendar tab**

  - Tap a future date
  - Tap "+ Add Meal" — confirm the modal opens with the recipe list
  - Pick a recipe — confirm it appears under the selected date
  - Tap "Remove" — confirm the meal disappears

- [ ] **Step 4: Test the Grocery List tab**

  - After adding meals to the calendar, switch to Grocery List
  - Confirm ingredients from those meals appear, merged and grouped
  - Tap items to check them off
  - Close and reopen the app — confirm checked state persists
  - Tap "Clear X checked items" → confirm Alert appears and items are unchecked after confirming

- [ ] **Step 5: Run the unit tests one final time**

  ```bash
  npm test
  ```
  Expected: all 8 tests pass.

- [ ] **Step 6: Commit**

  ```bash
  git commit --allow-empty -m "chore: react native phase complete — verified end-to-end on device"
  ```
