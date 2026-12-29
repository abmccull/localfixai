import { describe, expect, it } from "vitest";
import { MockPlankAndGoAdapter } from "../src/adapters/mock-adapter.js";
import { ConflictError, NotFoundError, ValidationError } from "../src/errors.js";

const NOW = new Date("2026-12-29T15:00:00Z");

function createAdapter(): MockPlankAndGoAdapter {
  return new MockPlankAndGoAdapter({ now: () => NOW });
}

describe("MockPlankAndGoAdapter", () => {
  it("maps representative ZIPs to the five service areas", async () => {
    const adapter = createAdapter();

    await expect(adapter.checkServiceArea("84101")).resolves.toMatchObject({
      inServiceArea: true,
      serviceAreaId: "salt_lake_county",
    });
    await expect(adapter.checkServiceArea("84015")).resolves.toMatchObject({
      inServiceArea: true,
      serviceAreaId: "davis_weber",
    });
    await expect(adapter.checkServiceArea("84401")).resolves.toMatchObject({
      inServiceArea: true,
      serviceAreaId: "davis_weber",
    });
    await expect(adapter.checkServiceArea("84601")).resolves.toMatchObject({
      inServiceArea: true,
      serviceAreaId: "utah_county",
    });
    await expect(adapter.checkServiceArea("84060")).resolves.toMatchObject({
      inServiceArea: true,
      serviceAreaId: "summit_county",
    });
    await expect(adapter.checkServiceArea("84770")).resolves.toMatchObject({
      inServiceArea: true,
      serviceAreaId: "st_george",
    });
    await expect(adapter.checkServiceArea("84321")).resolves.toMatchObject({
      inServiceArea: false,
      serviceAreaId: null,
    });
  });

  it("returns primary LVP/laminate and secondary hardwood/carpet", async () => {
    const catalog = await createAdapter().getFlooringOptions();
    const primary = catalog.options.filter((option) => option.tier === "primary");
    const secondary = catalog.options.filter((option) => option.tier === "secondary");

    expect(catalog.primaryShareNote).toContain("95%");
    expect(primary.map((option) => option.id)).toEqual([
      "click_lock_lvp",
      "waterproof_laminate",
    ]);
    expect(secondary.map((option) => option.id)).toEqual(["hardwood", "carpet"]);
  });

  it("returns weekday America/Denver slots and skips Sundays", async () => {
    const adapter = createAdapter();
    const result = await adapter.getAvailableSlots("84101", {
      startDate: "2026-12-30",
      endDate: "2027-01-03",
    });

    expect(result.timeZone).toBe("America/Denver");
    expect(result.slots.length).toBeGreaterThan(0);
    expect(result.slots.every((slot) => slot.visitType === "in_home_measure")).toBe(
      true
    );
    expect(result.slots.some((slot) => slot.slotId.includes("20270103"))).toBe(
      false
    );
  });

  it("creates a consented lead and books a matching slot", async () => {
    const adapter = createAdapter();
    const lead = await adapter.createLead({
      name: "Jane Homeowner",
      phone: "+18015550100",
      email: "jane@example.com",
      address: "123 Main St, Salt Lake City, UT 84101",
      projectDetails: "Replace kitchen and hallway with waterproof floors",
      sqFtRange: "500_to_1000",
      consentToContact: true,
      preferredFlooring: "click_lock_lvp",
    });

    expect(lead.consentToContact).toBe(true);
    expect(lead.consentSource).toBe("mcp");
    expect(lead.status).toBe("open");

    const slots = await adapter.getAvailableSlots("84101", {
      startDate: "2026-12-30",
      endDate: "2026-12-31",
    });
    const slot = slots.slots[0];
    expect(slot).toBeDefined();

    const booking = await adapter.bookEstimate(lead.leadId, slot!.slotId);
    expect(booking.status).toBe("confirmed");
    expect(booking.leadId).toBe(lead.leadId);

    await expect(adapter.bookEstimate(lead.leadId, slot!.slotId)).rejects.toThrow(
      ConflictError
    );
  });

  it("rejects leads outside the service area and unknown bookings", async () => {
    const adapter = createAdapter();

    await expect(
      adapter.createLead({
        name: "Out Of Area",
        phone: "+18015550100",
        email: "out@example.com",
        address: "1 Center St, Logan, UT 84321",
        projectDetails: "Need new floors in the kitchen",
        sqFtRange: "under_500",
        consentToContact: true,
      })
    ).rejects.toThrow(ValidationError);

    await expect(adapter.bookEstimate("lead_missing", "slot_84101_20261230_0900")).rejects.toThrow(
      NotFoundError
    );
  });
});
