import { TAMIL_NADU_DISTRICTS } from "./constants";
import type { DistrictRecord } from "./arena-types";

export const DISTRICTS: DistrictRecord[] = TAMIL_NADU_DISTRICTS.map((district) => ({
  id: district.name.toLowerCase(),
  name: { en: district.name, ta: district.nameTa },
  lat: district.lat,
  lng: district.lng,
  aliases: [district.name.toLowerCase(), district.nameTa],
}));
