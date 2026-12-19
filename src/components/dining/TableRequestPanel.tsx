"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import ContactActions from "@/components/layout/ContactActions";
import { Stepper } from "@/components/rooms/RoomRequestPanel";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PANEL, PanelNote } from "@/components/ui/request-panel";
import { RESTAURANT_NAME } from "@/lib/config";
import { addDaysISO, dateError, hotelToday, MAX_DAYS_AHEAD } from "@/lib/reservation";
import { replyPromise } from "@/lib/request-copy";
import { cn } from "@/lib/utils";

const subscribeToNothing = () => () => {};
/** The most guests a dining request takes online, as /book has it; larger groups call. */
const MAX_GUESTS = 20;

/**
 * The /dining page's request panel, beside the menu as the room page's is beside the room: the date and the number of
 * guests, and "Request a table", which opens /book's dining form with both filled in (/book?type=dining&checkin=…
 * &guests=…). A plain GET form, so it works before scripts load; /book checks everything again and asks for the time
 * and the guest's details. Nothing is reserved here.
 *
 * A date the request can't use shows why and holds the button back. The button is the view's one filled button
 * (`data-reserve-cta`: the phone bar's own steps aside while it is on screen).
 */
export default function TableRequestPanel({ responseTime, className }: { responseTime: string; className?: string }) {
  // Today in hotel time, read after hydration so a page cached overnight never offers yesterday.
  const today = useSyncExternalStore(subscribeToNothing, hotelToday, () => "");
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);
  // The date is uncontrolled, so one typed before the page's scripts load is kept, and picked up here.
  const dateField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const typed = dateField.current?.value ?? "";
    if (typed) setDate(typed);
  }, []);
  const error = date ? dateError(date, "", false) : "";
  const reply = replyPromise(responseTime);
  return (
    <form action="/book" method="get" aria-labelledby="table-panel-title" className={cn(PANEL, className)}>
      <input type="hidden" name="type" value="dining" />
      <div className="grid gap-1">
        <p className="eyebrow m-0 text-muted-foreground">Your table at {RESTAURANT_NAME}</p>
        <h2 id="table-panel-title" className="m-0 font-heading text-3xl leading-tight font-normal">
          Request a table
        </h2>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[24rem]:grid-cols-1">
        <div className="grid gap-1.5">
          <Label htmlFor="table-panel-date" className="eyebrow text-muted-foreground">
            Date
          </Label>
          <Input
            id="table-panel-date"
            name="checkin"
            type="date"
            min={today || undefined}
            max={today ? addDaysISO(today, MAX_DAYS_AHEAD) : undefined}
            ref={dateField}
            className="px-3"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? "table-panel-error" : "table-panel-groups"}
            onChange={e => setDate(e.target.value)}
          />
        </div>
        <Stepper
          name="guests"
          label="Guests"
          noun="guests"
          value={guests}
          min={1}
          max={MAX_GUESTS}
          onChange={setGuests}
          idPrefix="table-panel-"
        />
      </div>
      <div aria-live="polite" className="border-t pt-4 text-sm">
        {error ? (
          <p id="table-panel-error" className="m-0 font-semibold text-destructive">
            {error}
          </p>
        ) : (
          <p id="table-panel-groups" className="m-0 text-muted-foreground">
            Up to {MAX_GUESTS} guests online. For a larger group, please call us.
          </p>
        )}
      </div>

      <Button type="submit" variant="cta" size="lg" className="w-full" data-reserve-cta disabled={!!error}>
        Request a table
        <Icon name="arrow-right" className="m-nudge" />
      </Button>

      <PanelNote>
        We check the date and reply. Nothing is reserved until we confirm, and nothing is paid online.
        {reply && " " + reply + "."}
      </PanelNote>
      <div className="grid gap-3 border-t pt-4">
        <p className="eyebrow m-0 text-muted-foreground">Prefer to talk?</p>
        <ContactActions
          message={`Hello, I'd like to request a table at ${RESTAURANT_NAME}.`}
          className="gap-x-3 [&>*]:flex-1"
        />
      </div>
    </form>
  );
}
