import type { ServiceAreaId } from "../types.js";

export interface ServiceAreaDefinition {
  id: ServiceAreaId;
  name: string;
  counties: string[];
  consultantRegion: "wasatch_front" | "st_george";
  zips: readonly string[];
}

/**
 * ZIP coverage for the mock adapter. County assignments follow USPS/GeoNames
 * primary-county mapping. St. George includes city ZIPs plus the adjacent
 * Washington / Santa Clara / Ivins metro homeowners typically mean by that area.
 */
export const SERVICE_AREAS: readonly ServiceAreaDefinition[] = [
  {
    id: "davis_weber",
    name: "Davis/Weber",
    counties: ["Davis", "Weber"],
    consultantRegion: "wasatch_front",
    zips: [
      "84010",
      "84011",
      "84014",
      "84015",
      "84016",
      "84025",
      "84037",
      "84040",
      "84041",
      "84054",
      "84056",
      "84067",
      "84075",
      "84087",
      "84089",
      "84201",
      "84244",
      "84310",
      "84315",
      "84317",
      "84401",
      "84402",
      "84403",
      "84404",
      "84405",
      "84407",
      "84408",
      "84409",
      "84412",
      "84414",
      "84415",
    ],
  },
  {
    id: "salt_lake_county",
    name: "Salt Lake County",
    counties: ["Salt Lake"],
    consultantRegion: "wasatch_front",
    zips: [
      "84006",
      "84009",
      "84020",
      "84044",
      "84047",
      "84065",
      "84070",
      "84081",
      "84084",
      "84088",
      "84090",
      "84091",
      "84092",
      "84093",
      "84094",
      "84095",
      "84096",
      "84101",
      "84102",
      "84103",
      "84104",
      "84105",
      "84106",
      "84107",
      "84108",
      "84109",
      "84110",
      "84111",
      "84112",
      "84113",
      "84114",
      "84115",
      "84116",
      "84117",
      "84118",
      "84119",
      "84120",
      "84121",
      "84122",
      "84123",
      "84124",
      "84125",
      "84126",
      "84127",
      "84128",
      "84129",
      "84130",
      "84131",
      "84132",
      "84133",
      "84134",
      "84136",
      "84138",
      "84139",
      "84141",
      "84143",
      "84145",
      "84147",
      "84148",
      "84150",
      "84151",
      "84152",
      "84157",
      "84158",
      "84165",
      "84170",
      "84171",
      "84180",
      "84184",
      "84189",
      "84190",
      "84199",
    ],
  },
  {
    id: "utah_county",
    name: "Utah County",
    counties: ["Utah"],
    consultantRegion: "wasatch_front",
    zips: [
      "84003",
      "84004",
      "84005",
      "84013",
      "84042",
      "84043",
      "84045",
      "84048",
      "84057",
      "84058",
      "84059",
      "84062",
      "84097",
      "84601",
      "84602",
      "84603",
      "84604",
      "84605",
      "84606",
      "84626",
      "84633",
      "84651",
      "84653",
      "84655",
      "84660",
      "84663",
      "84664",
    ],
  },
  {
    id: "summit_county",
    name: "Summit County",
    counties: ["Summit"],
    consultantRegion: "wasatch_front",
    zips: [
      "84017",
      "84024",
      "84033",
      "84036",
      "84055",
      "84060",
      "84061",
      "84068",
      "84098",
    ],
  },
  {
    id: "st_george",
    name: "St. George",
    counties: ["Washington"],
    consultantRegion: "st_george",
    zips: ["84738", "84765", "84770", "84771", "84780", "84790", "84791"],
  },
];

const ZIP_INDEX = new Map<string, ServiceAreaDefinition>();

for (const area of SERVICE_AREAS) {
  for (const zip of area.zips) {
    ZIP_INDEX.set(zip, area);
  }
}

export function lookupServiceArea(zip: string): ServiceAreaDefinition | null {
  return ZIP_INDEX.get(zip) ?? null;
}

export function listSupportedZips(): string[] {
  return [...ZIP_INDEX.keys()].sort();
}
