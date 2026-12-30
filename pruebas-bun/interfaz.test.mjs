import test from "node:test";
test("La extensión reconoce la pista y respeta la pausa y la privacidad", async () => {
  await import("../tests/content-smoke.mjs");
});
