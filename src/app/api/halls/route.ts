import { adminCollectionRoute } from "@/lib/admin-route";
import { getHalls, addHall, updateHall, deleteHall } from "@/lib/db";
import { HALL_SCHEMA } from "@/lib/validation";
import type { Hall } from "@/lib/types";

// Guests (the booking form) only receive active halls.
export const { GET, POST, PATCH, DELETE } = adminCollectionRoute<Hall>({
  name: "halls",
  schema: HALL_SCHEMA,
  list: getHalls,
  add: addHall,
  update: updateHall,
  remove: deleteHall,
  publicFilter: h => h.active,
});
