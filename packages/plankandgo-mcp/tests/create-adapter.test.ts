import { describe, expect, it } from "vitest";
import { createAdapter } from "../src/adapters/create-adapter.js";
import { AdapterConfigError } from "../src/errors.js";

describe("createAdapter", () => {
  it("defaults to the mock adapter", () => {
    expect(createAdapter({}).kind).toBe("mock");
    expect(createAdapter({ PLANKANDGO_ADAPTER: "mock" }).kind).toBe("mock");
  });

  it("refuses production Operator OS configuration", () => {
    expect(() => createAdapter({ PLANKANDGO_ADAPTER: "operator-os" })).toThrow(
      AdapterConfigError
    );
    expect(() => createAdapter({ PLANKANDGO_ADAPTER: "production" })).toThrow(
      AdapterConfigError
    );
  });
});
