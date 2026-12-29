import { McpServer } from "@modelcontextprotocol/server";
import { createAdapter } from "./adapters/create-adapter.js";
import type { PlankAndGoAdapter } from "./adapters/plank-and-go-adapter.js";
import { createRateLimiterFromEnv, type RateLimiter } from "./rate-limit.js";
import { registerTools } from "./tools/register-tools.js";

export interface CreateServerOptions {
  adapter?: PlankAndGoAdapter;
  rateLimiter?: RateLimiter;
  clientKey?: string;
}

const defaultAdapter = createAdapter();
const defaultRateLimiter = createRateLimiterFromEnv();

export function createServer(options: CreateServerOptions = {}): McpServer {
  const server = new McpServer({
    name: "plankandgo-mcp",
    version: "0.1.0",
  });

  registerTools(server, {
    adapter: options.adapter ?? defaultAdapter,
    rateLimiter: options.rateLimiter ?? defaultRateLimiter,
    clientKey: options.clientKey,
  });

  return server;
}
