export function validateSecret(req: Request): boolean {
  const provided = req.headers.get("x-groce-bud-secret");
  const expected = Deno.env.get("GROCE_BUD_SECRET");
  return !!expected && provided === expected;
}
