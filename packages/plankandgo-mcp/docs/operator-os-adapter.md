# Operator OS adapter (documentation only)

This package **does not** call Plank & Go production systems. Local MCP clients use `MockPlankAndGoAdapter`. A future `OperatorOsAdapter` would implement the same `PlankAndGoAdapter` interface and talk to Operator OS.

Do not commit secrets. Load them from the environment at process start.

## Systems

| System | Role |
| --- | --- |
| [https://app.plankandgo.com](https://app.plankandgo.com) | Operator OS booking UI and application API |
| Supabase | Operator OS data store for leads, availability, and appointments |

Public homeowner booking currently starts at `https://app.plankandgo.com/book`. An MCP adapter should use authenticated server-side APIs, not scrape that page.

## Environment (never commit values)

```bash
PLANKANDGO_ADAPTER=operator-os
OPERATOR_OS_BASE_URL=https://app.plankandgo.com
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=          # only if a public read policy exists
SUPABASE_SERVICE_ROLE_KEY=  # server-side only; never ship to MCP clients
```

The current `createAdapter()` factory rejects `operator-os` / `production` so a mis-set env var cannot hit live booking.

## Suggested mapping

### `checkServiceArea(zip)`

1. Prefer an Operator OS coverage endpoint if one exists, for example `GET /api/service-area?zip=84101`.
2. Otherwise query a Supabase table such as `service_zips` (`zip`, `service_area_id`, `active`) with the service role from a trusted server, not from the assistant process on a laptop if that would expose the key.
3. Return the same `ServiceAreaMatch` shape the mock returns.

### `getFlooringOptions()`

1. Read the active catalog from Operator OS or a `flooring_products` / `flooring_categories` table.
2. Keep the residential mix note: click-lock LVP and waterproof laminate are the primary products.

### `getAvailableSlots(zip, dateRange)`

1. Resolve the ZIP to a consultant route (Wasatch Front vs St. George).
2. Call Operator OS availability, or read `availability_slots` in Supabase filtered by `service_area_id`, `starts_at`, and `status = 'open'`.
3. Convert timestamps to America/Denver ISO strings and return `slotId` values that `bookEstimate` can consume.

### `createLead(input)`

1. Require `consentToContact === true` before any insert.
2. Insert into a `leads` table (or `POST /api/leads`) with name, phone, email, address, project details, sq ft range, consent timestamp, and source `mcp`.
3. Do not send SMS/email from the MCP server unless a separate, reviewed notification path exists.
4. Return `leadId`.

Example Supabase insert shape (illustrative, not executed here):

```ts
await supabase.from("leads").insert({
  name: input.name,
  phone: input.phone,
  email: input.email,
  address: input.address,
  zip,
  project_details: input.projectDetails,
  sq_ft_range: input.sqFtRange,
  consent_to_contact: true,
  consent_captured_at: new Date().toISOString(),
  source: "mcp",
});
```

### `bookEstimate(leadId, slotId)`

1. Load the lead and confirm consent is present.
2. Confirm the slot is still open for the lead ZIP.
3. Create an appointment in Operator OS / `appointments`, mark the slot held or booked, and update the lead status.
4. Return the booking confirmation. Production notification (email/SMS) should stay inside Operator OS, not this MCP process.

## Safety rules for a real adapter

- Use HTTPS only.
- Keep the service role key on a server the homeowner's MCP client cannot read.
- Validate and rate-limit before any write.
- Log lead IDs, not raw phone numbers or emails.
- Treat booking as a write that needs the same consent captured on the lead.
- Never run production migrations from this package.
