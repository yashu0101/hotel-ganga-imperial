import { adminCollectionRoute } from "@/lib/admin-route";
import { getRateOverrides, addRateOverride, updateRateOverride, deleteRateOverride } from "@/lib/db";
import { RATE_OVERRIDE_SCHEMA, rangeError } from "@/lib/validation";
import type { RateOverride } from "@/lib/types";

// Admin only, and never shown on public pages, so nothing is revalidated.
export const { GET, POST, PATCH, DELETE } = adminCollectionRoute<RateOverride>({
  name: "rate-overrides",
  logNames: false,
  schema: RATE_OVERRIDE_SCHEMA,
  refine: rangeError,
  revalidate: false,
  list: getRateOverrides,
  add: addRateOverride,
  update: updateRateOverride,
  remove: deleteRateOverride,
});
