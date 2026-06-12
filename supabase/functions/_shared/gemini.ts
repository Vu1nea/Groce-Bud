import type { Recipe } from "./types.ts";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

const SYSTEM_PROMPT = `You are a recipe extraction assistant. Given a YouTube cooking video transcript, extract the recipe and return a JSON object with this exact structure:

{
  "title": "Recipe name",
  "instructions": "Full recipe steps as a single string",
  "ingredients": [
    {
      "name": "ingredient name (lowercase, no quantity)",
      "quantity": "numeric quantity or 'to taste' if unclear",
      "unit": "unit of measurement or empty string if not applicable",
      "category": "one of: produce | dairy | meat | pantry | spices | other"
    }
  ]
}

Rules:
- ingredient name must be lowercase and contain only the ingredient (e.g. "garlic", not "3 cloves of garlic")
- If quantity is unclear or not mentioned, use "to taste"
- If unit is not applicable (e.g. for whole items like eggs), use ""
- category must be exactly one of: produce, dairy, meat, pantry, spices, other`;

export async function extractRecipe(
  transcript: string,
  apiKey: string
): Promise<Recipe> {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: `${SYSTEM_PROMPT}\n\nTranscript:\n${transcript}` }],
        },
      ],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API responded with ${res.status}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");

  return JSON.parse(text) as Recipe;
}
