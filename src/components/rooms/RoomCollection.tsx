"use client";
import { useMemo, useState } from "react";
import RoomFilters, { NO_FILTER } from "@/components/rooms/RoomFilters";
import RoomRow from "@/components/rooms/RoomRow";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { filterRooms, rateBounds, roomInclusions, type RoomFilter } from "@/lib/rooms";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";

/**
 * The rooms on /rooms with their filter bar. The first render (the server's HTML) lists every room in the hotel's
 * order, so the page works and reads the same before scripts load. Filtering only hides and reorders rows.
 */
export default function RoomCollection({ rooms }: { rooms: Room[] }) {
  const [filter, setFilter] = useState<RoomFilter>(NO_FILTER);
  const shown = useMemo(() => filterRooms(rooms, filter), [rooms, filter]);
  const bounds = useMemo(() => rateBounds(rooms), [rooms]);
  const inclusions = useMemo(() => roomInclusions(rooms), [rooms]);
  return (
    <>
      {rooms.length > 1 && (
        <RoomFilters
          filter={filter}
          onChange={setFilter}
          total={rooms.length}
          shown={shown.length}
          bounds={bounds}
          inclusions={inclusions}
        />
      )}
      <Container className="pt-section">
        {shown.length ? (
          <div className="grid gap-20 md:gap-28">
            {shown.map((room, i) => (
              <RoomRow key={room.slug} room={room} index={i} total={shown.length} eager={i === 0} />
            ))}
          </div>
        ) : (
          <div className="grid max-w-[560px] justify-items-start gap-4 py-8">
            <h3 className="m-0 font-heading text-2xl font-normal">No room matches these filters</h3>
            <p className="m-0 text-muted-foreground">
              Try a higher price or fewer inclusions. Or tell us your dates and we&apos;ll suggest a room.
            </p>
            <Button variant="outline" onClick={() => setFilter(NO_FILTER)}>
              Clear filters
            </Button>
          </div>
        )}
        <p className="m-0 mt-20 max-w-[640px] text-sm text-muted-foreground md:mt-24">{REQUEST_COPY.ratesNote}</p>
      </Container>
    </>
  );
}
