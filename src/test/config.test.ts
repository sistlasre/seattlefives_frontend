// @vitest-environment node
import { loadEnv } from "vite";
import { describe, expect, it, vi } from "vitest";

const root = process.cwd();
describe("deployed backend configuration", () => {
  for (const mode of ["development", "production"]) {
    it(`uses the deployed HTTP API in ${mode}`, () => {
      vi.stubEnv("VITE_API_URL", undefined);
      const env = loadEnv(mode, root);
      expect(env.VITE_API_URL).toBe("https://h3ocuqdtx4.execute-api.us-east-1.amazonaws.com/api");
    });
  }
});
