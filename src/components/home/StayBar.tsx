"use client";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import Icon, { type PublicIconName } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDaysISO, hotelToday, MAX_DAYS_AHEAD, MAX_NIGHTS } from "@/lib/reservation";
import { cn } from "@/lib/utils";

const GUEST_OPTIONS = Array.from({ length: 20 }, (_, i) => i + 1);
const ROOM_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);
const subscribeToNothing = () => () => {};

/** A control inside a field: no box of its own (the field is the box), the site's focus ring on keyboard focus. */
const CONTROL =
  "h-auto w-full min-w-0 rounded-none border-0 bg-transparent p-0 font-sans text-base leading-[1.4] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

/**
 * One field of the panel: its icon, the label above in small capitals, the control below. On hover the whole field
 * warms a little (colour only). From 901px the fields sit in one row, a hairline between each.
 */
function Field({
  id,
  label,
  icon,
  className,
  children,
}: {
  id: string;
  label: string;
  icon: PublicIconName;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-sm px-4 py-2.5 transition-colors duration-200 ease-out hover:bg-band/50 md:flex-1 md:px-5",
        className,
      )}
    >
      <Icon name={icon} className="row-span-2 size-5 text-bronze dark:text-brass" />
      <Label htmlFor={id} className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </Label>
      {children}
    </div>
  );
}

/**
 * The home page's dates panel: arrival, departure, guests and rooms, then straight to /book with them filled in
 * (/book?checkin=…&checkout=…&guests=…&rooms=…). A plain GET form, so it works before JavaScript loads too.
 * Nothing here is required: /book asks for whatever is missing. "See rates" is the hero's one filled button
 * (`data-reserve-cta`, so the phone bar's own request button steps aside while it is on screen).
 *
 * Layout: below 601px check-in and check-out take a row each (a date field needs about 190px, more than half a
 * phone's width), Guests and Rooms share one, and the button is full width; from 601px the dates share a row too;
 * from 901px everything sits in one row, the button last. Fields never grow past their column (min-w-0).
 */
export default function StayBar({ className }: { className?: string }) {
  // Today in hotel time, read after hydration so a page cached overnight never offers yesterday.
  const today = useSyncExternalStore(subscribeToNothing, hotelToday, () => "");
  const [checkin, setCheckin] = useState("");
  const [checkout, setCheckout] = useState("");
  return (
    <form
      className={cn(
        "grid grid-cols-2 gap-1 rounded-md border border-border bg-card p-2 text-foreground shadow-[0_30px_70px_-28px_rgb(11_17_32/0.75),0_2px_6px_rgb(11_17_32/0.12)] md:flex md:items-center md:gap-0 md:p-2.5",
        className,
      )}
      action="/book"
      method="get"
      aria-label="Your dates"
    >
      <Field id="stay-checkin" label="Check-in" icon="calendar" className="col-span-2 sm:col-span-1">
        <Input
          id="stay-checkin"
          name="checkin"
          type="date"
          className={CONTROL}
          min={today || undefined}
          max={today ? addDaysISO(today, MAX_DAYS_AHEAD) : undefined}
          value={checkin}
          onChange={e => {
            const next = e.target.value;
            setCheckin(next);
            // Suggest one night, the most common stay, unless the guest already chose a later check-out.
            if (next && (!checkout || checkout <= next)) setCheckout(addDaysISO(next, 1));
          }}
        />
      </Field>
      <Field id="stay-checkout" label="Check-out" icon="calendar" className="col-span-2 sm:col-span-1 md:border-l">
        <Input
          id="stay-checkout"
          name="checkout"
          type="date"
          className={CONTROL}
          min={checkin ? addDaysISO(checkin, 1) : today ? addDaysISO(today, 1) : undefined}
          max={checkin ? addDaysISO(checkin, MAX_NIGHTS) : undefined}
          value={checkout}
          onChange={e => setCheckout(e.target.value)}
        />
      </Field>
      <Field id="stay-guests" label="Guests" icon="guests" className="md:border-l">
        <select id="stay-guests" name="guests" defaultValue="2" className={cn(CONTROL, "cursor-pointer")}>
          {GUEST_OPTIONS.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </Field>
      <Field id="stay-rooms" label="Rooms" icon="bed" className="md:border-l">
        <select id="stay-rooms" name="rooms" defaultValue="1" className={cn(CONTROL, "cursor-pointer")}>
          {ROOM_OPTIONS.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </Field>
      <Button
        type="submit"
        variant="cta"
        className="group col-span-2 min-h-12 md:ml-2 md:min-h-14 md:px-7"
        data-reserve-cta
      >
        See rates
        <Icon name="arrow-right" className="m-nudge" />
      </Button>
    </form>
  );
}
