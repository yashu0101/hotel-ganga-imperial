import Link from "next/link";
import ContactActions from "@/components/layout/ContactActions";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room } from "@/lib/types";

/**
 * The room page's closing band, in place of the footer's own invitation (the page passes `footerInvite={false}`):
 * a night panel framed by a brass hairline, asking for the guest's dates, with the request link, WhatsApp and a
 * call. The request is an outline button: the request panel above holds the page's one filled button. It fades in
 * as it scrolls into view.
 */
export default function RoomInvite({ room, href }: { room: Room; href: string }) {
  return (
    <section aria-labelledby="invite-heading" className="night bg-night py-section">
      <Container>
        <div
          data-reveal="fade"
          className="relative grid justify-items-center px-6 py-14 text-center before:pointer-events-none before:absolute before:inset-0 before:border before:border-brass/45 md:px-16 md:py-20"
        >
          <p className="eyebrow m-0 flex items-center gap-3 text-brass">
            <span aria-hidden="true">✦</span>
            Your stay in Sarnath
          </p>
          <h2 id="invite-heading" className="mt-5 max-w-[24ch] text-4xl text-balance">
            Tell us your dates. We&apos;ll reply with your room and rate.
          </h2>
          <div className="mt-9 flex flex-wrap justify-center gap-3 max-sm:w-full max-sm:flex-col">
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
          </div>
          <p className="m-0 mt-6 text-sm text-muted-foreground">{REQUEST_COPY.notHeld}</p>
        </div>
      </Container>
    </section>
  );
}
