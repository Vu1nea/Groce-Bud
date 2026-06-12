import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { validateSecret } from "../_shared/auth.ts";
import type { SaveRequest, Ingredient } from "../_shared/types.ts";

const VALID_CATEGORIES = new Set([
  "produce", "dairy", "meat", "pantry", "spices", "other",
]);

const USER_ID = "00000000-0000-0000-0000-000000000001";

function isValidIngredient(i: unknown): i is Ingredient {
  if (typeof i !== "object" || i === null) return false;
  const ing = i as Record<string, unknown>;
  return (
    typeof ing.name === "string" &&
    typeof ing.quantity === "string" &&
    typeof ing.unit === "string" &&
    VALID_CATEGORIES.has(ing.category as string)
  );
}

function isValidSaveRequest(b: unknown): b is SaveRequest {
  if (typeof b !== "object" || b === null) return false;
  const body = b as Record<string, unknown>;
  if (typeof body.videoUrl !== "string" || typeof body.channel !== "string")
    return false;
  const r = body.recipe as Record<string, unknown> | undefined;
  return (
    !!r &&
    typeof r.title === "string" &&
    typeof r.instructions === "string" &&
    Array.isArray(r.ingredients) &&
    (r.ingredients as unknown[]).every(isValidIngredient)
  );
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (!validateSecret(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (!isValidSaveRequest(body)) {
    return new Response(JSON.stringify({ error: "Invalid request body" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data: recipe, error: recipeErr } = await supabase
    .from("recipes")
    .insert({
      user_id: USER_ID,
      title: body.recipe.title,
      source_url: body.videoUrl,
      channel: body.channel,
      instructions: body.recipe.instructions,
    })
    .select("id")
    .single();

  if (recipeErr || !recipe) {
    return new Response(JSON.stringify({ error: "Failed to save recipe" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { error: ingredientsErr } = await supabase
    .from("ingredients")
    .insert(
      body.recipe.ingredients.map((ing) => ({
        recipe_id: recipe.id,
        name: ing.name,
        quantity: ing.quantity,
        unit: ing.unit,
        category: ing.category,
      }))
    );

  if (ingredientsErr) {
    return new Response(
      JSON.stringify({ error: "Failed to save ingredients" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  return new Response(JSON.stringify({ recipeId: recipe.id }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
