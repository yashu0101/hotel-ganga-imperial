import RoomCollection from "@/components/rooms/RoomCollection";
import { Container, SectionHeader } from "@/components/ui/section";
import { Separator } from "@/components/ui/separator";
import { countWord } from "@/lib/rooms";
import type { Room } from "@/lib/types";

/**
 * The home page's rooms, the first section after the hero (and the travel partner strip): the same editorial list as
 * /rooms (19 December 2026, the user's call), under the section's heading, closed by a line before Services that
 * draws in from the left as it comes into view. The filter bar sticks under the navbar only while this section is
 * on screen, so it lets go at the line. `#rooms` is the section's address, as before.
 */
export default function Rooms({ rooms }: { rooms: Room[] }) {
  if (!rooms.length) return null;
  return (
    <section id="rooms" aria-labelledby="rooms-heading" className="pt-section">
      <Container>
        <SectionHeader className="mb-10 max-sm:mb-6">
          <h2 id="rooms-heading">{rooms.length > 1 ? `${countWord(rooms.length)} ways to stay` : "Our rooms"}</h2>
        </SectionHeader>
      </Container>
      {/* The first row is below the fold here, so its photo loads lazily. */}
      <RoomCollection rooms={rooms} eagerFirst={false} />
      {/* The section's bottom padding sits above the line; Services' own top padding is the space below it. */}
      <Container className="pt-section">
        <Separator data-reveal="draw" />
      </Container>
    </section>
  );
}
