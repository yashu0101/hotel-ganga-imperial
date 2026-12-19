import Link from "next/link";
import ContactActions from "@/components/layout/ContactActions";
import InviteBand from "@/components/layout/InviteBand";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";

/**
 * The room page's closing band (InviteBand), asking for the guest's dates, with the request link, WhatsApp and a
 * call. The request is an outline button: the request panel above holds the page's one filled button.
 */
export default function RoomInvite({ room, href }: { room: Room; href: string }) {
  return (
    <InviteBand
      headingId="invite-heading"
      eyebrow="Your stay in Sarnath"
      title="Tell us your dates. We'll reply with your room and rate."
      note={REQUEST_COPY.notHeld}
    >
      <Button asChild variant="outline" className="max-sm:w-full">
        <Link href={href}>
          Request this room<span className="sr-only">: the {room.name}</span>
          <Icon name="arrow-right" className="m-nudge" />
        </Link>
      </Button>
      <ContactActions
        message={`Hello, I'd like to ask about the ${room.name}.`}
        className="justify-center gap-x-3 max-sm:flex-col"
      />
    </InviteBand>
  );
}
