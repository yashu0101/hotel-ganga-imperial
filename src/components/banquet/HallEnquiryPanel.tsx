import Link from "next/link";
import ContactActions from "@/components/layout/ContactActions";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { PANEL, PanelNote } from "@/components/ui/request-panel";
import { hallTitle } from "@/lib/hotel-content";
import { replyPromise } from "@/lib/request-copy";
import type { Hall } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A hall page's enquiry panel, beside the hall as the room page's request panel is beside the room: the capacity
 * where the room has its rate, "Enquire about this hall" (the view's one filled button, `data-reserve-cta`: the phone
 * bar's own steps aside while it is on screen), what we confirm and that nothing is held, the reply time when set,
 * then a call or WhatsApp. It hands the enquiry to /book with the hall chosen; /book asks for the date and guests,
 * since a banquet's guest count can't travel in the link yet.
 */
export default function HallEnquiryPanel({
  hall,
  href,
  responseTime,
  className,
}: {
  hall: Hall;
  href: string;
  responseTime: string;
  className?: string;
}) {
  const reply = replyPromise(responseTime);
  return (
    <section aria-labelledby="hall-panel-title" className={cn(PANEL, className)}>
      <div className="grid gap-1">
        <h2 id="hall-panel-title" className="eyebrow m-0 text-muted-foreground">
          Your event in the {hall.name}
        </h2>
        {hall.capacity && <p className="m-0 mt-2 font-heading text-3xl leading-tight">{hall.capacity}</p>}
        {hall.location && <p className="m-0 text-sm text-muted-foreground">{hall.location}</p>}
      </div>
      <Button asChild variant="cta" size="lg" className="w-full">
        <Link href={href} data-reserve-cta>
          Enquire about this hall
          <Icon name="arrow-right" className="m-nudge" />
        </Link>
      </Button>
      <PanelNote>
        <span>We confirm the number of guests, seating layout and availability for your date when we reply.</span>{" "}
        Nothing is reserved until we have agreed the details with you.
        {reply && " " + reply + "."}
      </PanelNote>
      <div className="grid gap-3 border-t pt-4">
        <p className="eyebrow m-0 text-muted-foreground">Prefer to talk?</p>
        <ContactActions
          message={`Hello, I'd like to ask about the ${hallTitle(hall.name)} at Hotel Ganga Imperial.`}
          className="gap-x-3 [&>*]:flex-1"
        />
      </div>
    </section>
  );
}
