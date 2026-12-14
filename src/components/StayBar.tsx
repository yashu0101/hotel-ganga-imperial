"use client";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDaysISO, hotelToday, MAX_DAYS_AHEAD, MAX_NIGHTS } from "@/lib/reservation";
import { cn } from "@/lib/utils";

const GUEST_OPTIONS = Array.from({ length: 20 }, (_, i) => i + 1);
const subscribeToNothing = () => () => {};

/** On hover a field's border warms to brass, as the dates bar's top edge is (keyboard focus keeps its own ring). */
const FIELD_HOVER = "hover:border-brass";

/** A native select drawn like the ui Input beside it (same height, border, surface and focus ring). */
const SELECT = cn(
  "box-border h-12 w-full min-w-0 rounded-sm border border-input bg-card px-4 py-3 font-sans text-base leading-[1.4] text-foreground transition-[border-color] duration-200 focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
  FIELD_HOVER,
);

/**
 * The home page's dates bar: arrival, departure and guests, then straight to /book with them filled in
 * (/book?checkin=…&checkout=…&guests=…). A plain GET form, so it works before JavaScript loads too.
 * Nothing here is required: /book asks for whatever is missing.
 *
 * Layout: one column on phones (a date field needs about 190px, more than half a phone's width), two columns from
 * 601px (Guests shares its row with the button), four from 901px. Fields never grow past their column (min-w-0).
 */
export default function StayBar({ className }: { className?: string }) {
  // Today in hotel time, read after hydration so a page cached overnight never offers yesterday.
  const today = useSyncExternalStore(subscribeToNothing, hotelToday, () => "");
  const [checkin, setCheckin] = useState("");
  const [checkout, setCheckout] = useState("");
  return (
    <form
      className={cn(
        "grid grid-cols-1 items-end gap-4 rounded-sm border border-t-2 border-border border-t-brass bg-card p-4 shadow-lg sm:grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.7fr)_auto] lg:p-6",
        className,
      )}
      action="/book"
      method="get"
      aria-label="Your dates"
    >
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="stay-checkin">Check-in</Label>
        <Input
          id="stay-checkin"
          name="checkin"
          type="date"
          className={FIELD_HOVER}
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
      </div>
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="stay-checkout">Check-out</Label>
        <Input
          id="stay-checkout"
          name="checkout"
          type="date"
          className={FIELD_HOVER}
          min={checkin ? addDaysISO(checkin, 1) : today ? addDaysISO(today, 1) : undefined}
          max={checkin ? addDaysISO(checkin, MAX_NIGHTS) : undefined}
          value={checkout}
          onChange={e => setCheckout(e.target.value)}
        />
      </div>
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="stay-guests">Guests</Label>
        <select id="stay-guests" name="guests" defaultValue="2" className={SELECT}>
          {GUEST_OPTIONS.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" className="min-w-38" data-reserve-cta>
        See rates
      </Button>
    </form>
  );
}
