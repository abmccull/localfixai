import type { FlooringCatalog } from "../types.js";

export const FLOORING_CATALOG: FlooringCatalog = {
  primaryShareNote:
    "Click-lock LVP and waterproof laminate make up about 95% of Plank & Go residential installs. Hardwood and carpet are secondary options.",
  options: [
    {
      id: "click_lock_lvp",
      name: "Click-lock luxury vinyl plank (LVP)",
      tier: "primary",
      shareOfResidentialInstalls: "Primary — part of the ~95% residential mix with waterproof laminate",
      summary:
        "Floating click-lock LVP is the most common residential recommendation for busy Utah homes, including kitchens, basements, and pet households.",
      bestFor: [
        "Kitchens, mudrooms, and basements",
        "Homes with dogs or heavy traffic",
        "Homeowners who want a wood look with easier care",
      ],
      notes:
        "Confirm the specific product is rated for the room, subfloor, and any radiant heat. A waterproof surface does not replace slab moisture testing.",
    },
    {
      id: "waterproof_laminate",
      name: "Waterproof laminate",
      tier: "primary",
      shareOfResidentialInstalls: "Primary — part of the ~95% residential mix with click-lock LVP",
      summary:
        "Waterproof laminate is the other core residential product. It is often compared side-by-side with LVP during the in-home consultation.",
      bestFor: [
        "Main living areas that need a wood look",
        "Households comparing texture, feel, and warranty",
        "Projects that may mix laminate with LVP by room",
      ],
      notes:
        "Laminate AC ratings and LVP wear-layer thickness measure different things. Compare samples in the home lighting rather than treating either score as universal.",
    },
    {
      id: "hardwood",
      name: "Hardwood",
      tier: "secondary",
      shareOfResidentialInstalls: "Secondary",
      summary:
        "Hardwood is available for homeowners who want a natural wood floor. It is less common than LVP and waterproof laminate in current residential volume.",
      bestFor: [
        "Main living areas where refinishing later matters",
        "Homeowners who prefer real wood grain and repairability",
      ],
      notes:
        "Solid hardwood generally should not go directly over concrete. Engineered products may be considered after moisture and acclimation requirements are checked.",
    },
    {
      id: "carpet",
      name: "Carpet",
      tier: "secondary",
      shareOfResidentialInstalls: "Secondary",
      summary:
        "Carpet is a secondary option, typically for bedrooms or rooms where softness matters more than hard-surface durability.",
      bestFor: ["Bedrooms", "Bonus rooms where comfort is the priority"],
      notes:
        "Ask during the consultation if carpet is in scope. Hard-surface products remain the default recommendation for most whole-home projects.",
    },
  ],
};
