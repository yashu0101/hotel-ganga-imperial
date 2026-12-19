"use client";
import { useMemo, useState } from "react";
import RoomFilters, { NO_FILTER } from "@/components/rooms/RoomFilters";
import RoomRow from "@/components/rooms/RoomRow";
import { Container } from "@/components/ui/section";
import { filterRooms, rateBounds, type RoomFilter } from "@/lib/rooms";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";

/**
 * The rooms on /rooms with their filter bar. The first render (the server's HTML) lists every room in the hotel's
 * order, so the page works and reads the same before scripts load. Used on /rooms and on the home page; `eagerFirst`
 * loads the first row's photo at once (on /rooms it is near the top). Filtering only hides and reorders rows, and the
 * price slider stops at the cheapest rate, so at least one room always shows.
 */
export default function RoomCollection({ rooms, eagerFirst = true }: { rooms: Room[]; eagerFirst?: boolean }) {
  const [filter, setFilter] = useState<RoomFilter>(NO_FILTER);
  const shown = useMemo(() => filterRooms(rooms, filter), [rooms, filter]);
  const bounds = useMemo(() => rateBounds(rooms), [rooms]);
  return (
    <>
      {rooms.length > 1 && (
        <RoomFilters filter={filter} onChange={setFilter} total={rooms.length} shown={shown.length} bounds={bounds} />
      )}
      <Container className="pt-section">
        <div className="grid gap-20 md:gap-28 lg:gap-40">
          {shown.map((room, i) => (
            <RoomRow key={room.slug} room={room} index={i} total={shown.length} eager={eagerFirst && i === 0} />
          ))}
        </div>
        <p className="m-0 mt-20 max-w-[640px] text-sm text-muted-foreground md:mt-24">{REQUEST_COPY.ratesNote}</p>
      </Container>
    </>
  );
}
