import { adminCollectionRoute } from "@/lib/admin-route";
import { getRoomBlocks, addRoomBlock, updateRoomBlock, deleteRoomBlock } from "@/lib/db";
import { ROOM_BLOCK_SCHEMA, rangeError } from "@/lib/validation";
import type { RoomBlock } from "@/lib/types";

// Admin only, and never shown on public pages, so nothing is revalidated.
export const { GET, POST, PATCH, DELETE } = adminCollectionRoute<RoomBlock>({
  name: "room-blocks",
  logNames: false,
  schema: ROOM_BLOCK_SCHEMA,
  refine: rangeError,
  revalidate: false,
  list: getRoomBlocks,
  add: addRoomBlock,
  update: updateRoomBlock,
  remove: deleteRoomBlock,
});
