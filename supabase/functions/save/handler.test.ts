import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { stub } from "https://deno.land/std@0.224.0/testing/mock.ts";
import { handler } from "./handler.ts";

const VALID_RECIPE = {
  title: "Spaghetti Carbonara",
  instructions: "Cook pasta. Mix eggs and cheese.",
  ingredients: [
    { name: "spaghetti", quantity: "200", unit: "g", category: "pantry" },
    { name: "eggs", quantity: "2", unit: "", category: "dairy" },
  ],
};

const VALID_BODY = {
  recipe: VALID_RECIPE,
  videoUrl: "https://youtube.com/watch?v=abc123",
  videoTitle: "Spaghetti Carbonara",
  channel: "FoodChannel",
};

function makeRequest(body: unknown, includeSecret = false): Request {
  return new Request("http://localhost/save", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(includeSecret ? { "x-groce-bud-secret": "test-secret" } : {}),
    },
    body: JSON.stringify(body),
  });
}

function mockSupabase(recipeId = "test-uuid-123") {
  return stub(globalThis, "fetch", (input: RequestInfo | URL) => {
    const url = input.toString();
    if (url.includes("/rest/v1/recipes")) {
      return Promise.resolve(
        new Response(JSON.stringify([{ id: recipeId }]), { status: 201 })
      );
    }
    if (url.includes("/rest/v1/ingredients")) {
      return Promise.resolve(new Response(JSON.stringify([]), { status: 201 }));
    }
    return Promise.resolve(new Response("{}", { status: 200 }));
  });
}

Deno.test("save: returns 401 without secret header", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  const res = await handler(makeRequest(VALID_BODY, false));
  assertEquals(res.status, 401);
});

Deno.test("save: returns 400 for missing recipe field", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  const { recipe: _, ...noRecipe } = VALID_BODY;
  const res = await handler(makeRequest(noRecipe, true));
  assertEquals(res.status, 400);
});

Deno.test("save: returns 400 for ingredient with invalid category", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  const badBody = {
    ...VALID_BODY,
    recipe: {
      ...VALID_RECIPE,
      ingredients: [
        { name: "pasta", quantity: "200", unit: "g", category: "INVALID" },
      ],
    },
  };
  const res = await handler(makeRequest(badBody, true));
  assertEquals(res.status, 400);
});

Deno.test("save: returns recipeId on success", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  Deno.env.set("SUPABASE_URL", "https://mock.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");

  const fetchStub = mockSupabase("new-recipe-uuid");
  try {
    const res = await handler(makeRequest(VALID_BODY, true));
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.recipeId, "new-recipe-uuid");
  } finally {
    fetchStub.restore();
  }
});
