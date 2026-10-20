import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { randomUUID } from "node:crypto";

if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", { writable: true, value: vi.fn().mockImplementation((query: string) => ({
    matches: false, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  })) });
  Object.defineProperty(globalThis.crypto, "randomUUID", { value: randomUUID });
}
afterEach(() => {
  cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
  if (typeof window !== "undefined") localStorage.clear();
});
