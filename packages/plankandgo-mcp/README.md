# Plank & Go MCP server

Local Model Context Protocol (MCP) server that lets Claude, Cursor, and other MCP clients help a Utah homeowner request a flooring estimate or book a free in-home measure with Plank & Go.

This package is **mock-backed**. It never calls `app.plankandgo.com`, Supabase, or any other production API, and it never books a real appointment.

## Tools

| Tool | Purpose |
| --- | --- |
| `check_service_area` | Check a ZIP against Davis/Weber, Salt Lake County, Utah County, Summit County, and St. George |
| `get_flooring_options` | List products. Click-lock LVP and waterproof laminate are ~95% of residential installs; hardwood and carpet are secondary |
| `get_available_slots` | List mock in-home measure windows for a ZIP and date range |
| `create_lead` | Capture name, phone, email, address, project details, sq ft range, and contact consent |
| `book_estimate` | Book a mock in-home measure for a lead and slot |

Typical flow: `check_service_area` → `get_flooring_options` → `get_available_slots` → `create_lead` → `book_estimate`.

## Requirements

- Node.js 20.3 or later
- npm 9 or later

## Setup

From the repository root:

```bash
cd packages/plankandgo-mcp
npm install
npm test
npm run build
```

Copy `.env.example` only if you want to override rate limits. Leave `PLANKANDGO_ADAPTER=mock`.

## Run locally

```bash
cd packages/plankandgo-mcp
npm run build
node dist/index.js
```

The process speaks MCP over stdio. Log lines go to stderr so stdout stays reserved for JSON-RPC.

During development you can also run:

```bash
npx tsx src/index.ts
```

## Claude Desktop

Add a server entry to Claude Desktop config (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "plankandgo": {
      "command": "node",
      "args": ["/absolute/path/to/localfixai/packages/plankandgo-mcp/dist/index.js"],
      "env": {
        "PLANKANDGO_ADAPTER": "mock"
      }
    }
  }
}
```

Restart Claude Desktop after saving. Ask it to check a ZIP such as `84101`, then walk through a mock estimate.

## Cursor

In Cursor MCP settings, add a stdio server:

```json
{
  "mcpServers": {
    "plankandgo": {
      "command": "node",
      "args": ["/absolute/path/to/localfixai/packages/plankandgo-mcp/dist/index.js"],
      "env": {
        "PLANKANDGO_ADAPTER": "mock"
      }
    }
  }
}
```

Use the built `dist/index.js` path, or `npx tsx` with `src/index.ts` while iterating. Keep the adapter on `mock`.

## Safety behavior

- **Mock adapter only.** `createAdapter()` returns in-memory data. Setting `PLANKANDGO_ADAPTER` to `operator-os` or `production` throws instead of calling live systems.
- **Input validation.** ZIP, phone, email, address, date range, sq ft range, and IDs are checked before adapter calls.
- **Consent.** `create_lead` requires `consent_to_contact: true`. The mock stores `consentCapturedAt` and `consentSource: "mcp"`. Booking refuses leads without consent.
- **Rate limiting.** Read tools default to 60 calls/minute; write tools default to 10 calls/minute. Override with `PLANKANDGO_READ_RATE_LIMIT`, `PLANKANDGO_WRITE_RATE_LIMIT`, and `PLANKANDGO_RATE_LIMIT_WINDOW_MS`.
- **PII.** Tool logs redact name, phone, email, and address.

## Adapter interface

All tools go through `PlankAndGoAdapter`:

- `checkServiceArea(zip)`
- `getFlooringOptions()`
- `getAvailableSlots(zip, dateRange)`
- `createLead(input)`
- `bookEstimate(leadId, slotId)`

`MockPlankAndGoAdapter` keeps leads, booked slots, and generated America/Denver consultation windows in memory. Sunday is closed. Default windows are 9:00, 11:00, 13:00, and 15:00 local time, 90 minutes each.

## Real Operator OS adapter

A production adapter would implement the same interface against Operator OS (`https://app.plankandgo.com`) and its Supabase backend. That work is documented in [docs/operator-os-adapter.md](docs/operator-os-adapter.md) and is **not implemented** here. Do not put Supabase keys in this repo.

## Tests

```bash
cd packages/plankandgo-mcp
npm test
```

Tests use the mock adapter and an in-process MCP client. They do not open production network connections.

## Service area notes

The mock ZIP table covers the five areas named for this server. St. George includes St. George city ZIPs plus adjacent Washington, Santa Clara, and Ivins ZIPs that homeowners commonly treat as the St. George area. Logan (`84321`) and other Utah ZIPs outside the table return `inServiceArea: false`.
