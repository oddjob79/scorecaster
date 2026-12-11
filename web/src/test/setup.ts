import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./server";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

afterEach(() => {
  // Testing Library only cleans up by itself when Vitest's globals are on.
  cleanup();
  server.resetHandlers();
  localStorage.clear();
});

afterAll(() => server.close());
