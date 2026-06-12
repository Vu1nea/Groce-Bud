import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { stub } from "https://deno.land/std@0.224.0/testing/mock.ts";
import { handler } from "./handler.ts";

const VALID_BODY = {
  transcript: "Today we make spaghetti carbonara. Cook 200g spaghetti.",
  videoUrl: "https://youtube.com/watch?v=abc123",
  videoTitle: "Spaghetti Carbonara",
  channel: "FoodChannel",
};

const MOCK_RECIPE = {
  title: "Spaghetti Carbonara",
  instructions: "Cook pasta. Mix eggs and cheese. Combine.",
  ingredients: [
    { name: "spaghetti", quantity: "200", unit: "g", category: "pantry" },
    { name: "eggs", quantity: "2", unit: "", category: "dairy" },
  ],
};

function makeRequest(body: unknown, includeSecret = false): Request {
  return new Request("http://localhost/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(includeSecret ? { "x-groce-bud-secret": "test-secret" } : {}),
    },
    body: JSON.stringify(body),
  });
}

Deno.test("analyze: OPTIONS returns 200 with CORS headers", async () => {
  const req = new Request("http://localhost/analyze", { method: "OPTIONS" });
  const res = await handler(req);
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("access-control-allow-origin"), "*");
});

Deno.test("analyze: returns 401 without secret header", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  const res = await handler(makeRequest(VALID_BODY, false));
  assertEquals(res.status, 401);
});

Deno.test("analyze: returns 400 for missing transcript", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  const { transcript: _, ...noTranscript } = VALID_BODY;
  const res = await handler(makeRequest(noTranscript, true));
  assertEquals(res.status, 400);
});

Deno.test("analyze: returns 400 for invalid JSON body", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  const req = new Request("http://localhost/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-groce-bud-secret": "test-secret",
    },
    body: "not-json",
  });
  const res = await handler(req);
  assertEquals(res.status, 400);
});

Deno.test("analyze: returns extracted recipe for valid request", async () => {
  Deno.env.set("GROCE_BUD_SECRET", "test-secret");
  Deno.env.set("GEMINI_API_KEY", "test-key");

  const geminiResponse = {
    candidates: [{ content: { parts: [{ text: JSON.stringify(MOCK_RECIPE) }] } }],
  };

  const fetchStub = stub(globalThis, "fetch", () =>
    Promise.resolve(new Response(JSON.stringify(geminiResponse), { status: 200 }))
  );

  try {
    const res = await handler(makeRequest(VALID_BODY, true));
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.title, "Spaghetti Carbonara");
    assertEquals(body.ingredients.length, 2);
  } finally {
    fetchStub.restore();
  }
});
