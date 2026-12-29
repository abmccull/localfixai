import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { afterEach, describe, expect, it } from "vitest";
import { MockPlankAndGoAdapter } from "../src/adapters/mock-adapter.js";
import { RateLimiter } from "../src/rate-limit.js";
import { createServer } from "../src/server.js";

interface Harness {
  client: Client;
  close: () => Promise<void>;
}

async function startHarness(options?: {
  writeLimit?: number;
}): Promise<Harness> {
  const adapter = new MockPlankAndGoAdapter({
    now: () => new Date("2026-12-29T15:00:00Z"),
  });
  const rateLimiter = new RateLimiter({
    windowMs: 60_000,
    readLimit: 50,
    writeLimit: options?.writeLimit ?? 10,
  });

  const handler = createMcpHandler(() =>
    createServer({ adapter, rateLimiter, clientKey: "test" })
  );

  const transport = new StreamableHTTPClientTransport(
    new URL("http://test.local/mcp"),
    {
      fetch: (url, init) => handler.fetch(new Request(url, init)),
    }
  );

  const client = new Client(
    { name: "plankandgo-test", version: "0.1.0" },
    { versionNegotiation: { mode: "auto" } }
  );
  await client.connect(transport);

  return {
    client,
    close: async () => {
      await client.close();
      await handler.close();
    },
  };
}

function structured(result: { structuredContent?: unknown }): Record<string, unknown> {
  return (result.structuredContent ?? {}) as Record<string, unknown>;
}

describe("plankandgo MCP server", () => {
  let harness: Harness | undefined;

  afterEach(async () => {
    if (harness) {
      await harness.close();
      harness = undefined;
    }
  });

  it("lists the five quote and booking tools", async () => {
    harness = await startHarness();
    const listed = await harness.client.listTools();
    expect(listed.tools.map((tool) => tool.name).sort()).toEqual([
      "book_estimate",
      "check_service_area",
      "create_lead",
      "get_available_slots",
      "get_flooring_options",
    ]);
  });

  it("checks service area and flooring options", async () => {
    harness = await startHarness();

    const area = await harness.client.callTool({
      name: "check_service_area",
      arguments: { zip: "84101" },
    });
    expect(area.isError).toBeFalsy();
    expect(structured(area).inServiceArea).toBe(true);

    const flooring = await harness.client.callTool({
      name: "get_flooring_options",
      arguments: {},
    });
    expect(flooring.isError).toBeFalsy();
    expect(String(structured(flooring).primaryShareNote)).toContain("95%");
  });

  it("creates a lead only with consent and books a slot", async () => {
    harness = await startHarness();

    const denied = await harness.client.callTool({
      name: "create_lead",
      arguments: {
        name: "Jane Homeowner",
        phone: "801-555-0100",
        email: "jane@example.com",
        address: "123 Main St, Salt Lake City, UT 84101",
        project_details: "Replace kitchen and hallway floors",
        sq_ft_range: "500_to_1000",
        consent_to_contact: false,
      },
    });
    expect(denied.isError).toBe(true);

    const created = await harness.client.callTool({
      name: "create_lead",
      arguments: {
        name: "Jane Homeowner",
        phone: "801-555-0100",
        email: "jane@example.com",
        address: "123 Main St, Salt Lake City, UT 84101",
        project_details: "Replace kitchen and hallway floors",
        sq_ft_range: "500_to_1000",
        consent_to_contact: true,
      },
    });
    expect(created.isError).toBeFalsy();
    const leadId = String(structured(created).leadId);

    const slots = await harness.client.callTool({
      name: "get_available_slots",
      arguments: {
        zip: "84101",
        start_date: "2026-12-30",
        end_date: "2026-12-31",
      },
    });
    expect(slots.isError).toBeFalsy();
    const slotList = structured(slots).slots as Array<{ slotId: string }>;
    expect(slotList.length).toBeGreaterThan(0);

    const booked = await harness.client.callTool({
      name: "book_estimate",
      arguments: {
        lead_id: leadId,
        slot: slotList[0]?.slotId,
      },
    });
    expect(booked.isError).toBeFalsy();
    expect(structured(booked).status).toBe("confirmed");
  });

  it("rate limits write tools", async () => {
    harness = await startHarness({ writeLimit: 1 });

    const first = await harness.client.callTool({
      name: "create_lead",
      arguments: {
        name: "Jane Homeowner",
        phone: "801-555-0100",
        email: "jane@example.com",
        address: "123 Main St, Salt Lake City, UT 84101",
        project_details: "Replace kitchen and hallway floors",
        sq_ft_range: "500_to_1000",
        consent_to_contact: true,
      },
    });
    expect(first.isError).toBeFalsy();

    const second = await harness.client.callTool({
      name: "create_lead",
      arguments: {
        name: "John Homeowner",
        phone: "801-555-0101",
        email: "john@example.com",
        address: "456 State St, Salt Lake City, UT 84101",
        project_details: "Need laminate in the basement rooms",
        sq_ft_range: "1000_to_2000",
        consent_to_contact: true,
      },
    });
    expect(second.isError).toBe(true);
    expect(String(structured(second).error)).toBe("RATE_LIMITED");
  });
});
