import { beforeEach, vi } from "vitest";

// Tests must never call the live services. A test that needs a response stubs fetch itself.
beforeEach(() => {
  vi.stubGlobal("fetch", () => {
    throw new Error("Unmocked network call in a test");
  });
});
