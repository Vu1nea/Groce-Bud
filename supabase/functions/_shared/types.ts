export type IngredientCategory =
  | "produce"
  | "dairy"
  | "meat"
  | "pantry"
  | "spices"
  | "other";

export interface Ingredient {
  name: string;
  quantity: string;
  unit: string;
  category: IngredientCategory;
}

export interface Recipe {
  title: string;
  instructions: string;
  ingredients: Ingredient[];
}

export interface AnalyzeRequest {
  transcript: string;
  videoUrl: string;
  videoTitle: string;
  channel: string;
}

export interface SaveRequest {
  recipe: Recipe;
  videoUrl: string;
  videoTitle: string;
  channel: string;
}
