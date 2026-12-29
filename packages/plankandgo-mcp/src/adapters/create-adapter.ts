import { AdapterConfigError } from "../errors.js";
import { MockPlankAndGoAdapter } from "./mock-adapter.js";
import type { PlankAndGoAdapter } from "./plank-and-go-adapter.js";

/**
 * Always returns the in-memory mock. A live Operator OS adapter is documented
 * but intentionally not implemented, so local MCP clients cannot book real
 * appointments or call production APIs.
 */
export function createAdapter(
  env: NodeJS.ProcessEnv = process.env
): PlankAndGoAdapter {
  const requested = (env.PLANKANDGO_ADAPTER ?? "mock").trim().toLowerCase();

  switch (requested) {
    case "":
    case "mock":
      return new MockPlankAndGoAdapter();
    case "operator-os":
    case "operator_os":
    case "production":
      throw new AdapterConfigError(
        "The Operator OS adapter is not implemented in this package. Keep PLANKANDGO_ADAPTER=mock. See docs/operator-os-adapter.md."
      );
    default: {
      throw new AdapterConfigError(
        `Unknown PLANKANDGO_ADAPTER "${requested}". Only "mock" is supported.`
      );
    }
  }
}
