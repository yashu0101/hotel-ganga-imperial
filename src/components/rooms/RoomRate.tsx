import { Badge } from "@/components/ui/badge";
import { ILLUSTRATION_IMAGES } from "@/lib/config";
import { rateParts } from "@/lib/reservation";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The disclosure a sample room image carries, wherever it appears. */
export function roomImageLabel(room: Pick<Room, "image" | "sample">) {
  if (!room.sample) return "";
  return ILLUSTRATION_IMAGES.includes(room.image) ? "Room illustration" : "Representative photo";
}

/**
 * A room's rate block: each rate on its own line, then "per night + GST" (and "Example rate" until approved).
 * `className` styles the block; the price takes its font size (default text-lg, e.g. "text-3xl" in a room row).
 * `room-rate` stays as a test hook.
 */
export function RoomRate({ room, className }: { room: Room; className?: string }) {
  const parts = rateParts(room);
  const price = "m-0 grid text-[length:inherit] leading-[1.35]";
  return (
    <div className={cn("room-rate text-lg", className)}>
      {parts.length ? (
        <>
          <p className={cn("num", price)}>
            {parts.map(part => (
              <span key={part}>{part}</span>
            ))}
          </p>
          {/* min-h-6: the "Example rate" badge doesn't make this line taller than the line without it. */}
          <small className="flex min-h-6 flex-wrap content-start items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {REQUEST_COPY.perNight}
            {room.sampleRate && <Badge variant="sample">Example rate</Badge>}
          </small>
        </>
      ) : (
        <p className={price}>Rate on request</p>
      )}
    </div>
  );
}
