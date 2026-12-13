"use client";
import { useState, useSyncExternalStore } from "react";
import { addDaysISO, hotelToday, MAX_DAYS_AHEAD, MAX_NIGHTS } from "@/lib/reservation";

const GUEST_OPTIONS = Array.from({ length: 20 }, (_, i) => i + 1);
const subscribeToNothing = () => () => {};

/**
 * The home page's dates bar: arrival, departure and guests, then straight to /book with them filled in
 * (/book?checkin=…&checkout=…&guests=…). A plain GET form, so it works before JavaScript loads too.
 * Nothing here is required: /book asks for whatever is missing.
 */
export default function StayBar() {
  // Today in hotel time, read after hydration so a page cached overnight never offers yesterday.
  const today = useSyncExternalStore(subscribeToNothing, hotelToday, () => "");
  const [checkin, setCheckin] = useState("");
  const [checkout, setCheckout] = useState("");
  return (
    <form className="stay-bar" action="/book" method="get" aria-label="Your dates">
      <div className="field">
        <label htmlFor="stay-checkin">Check-in</label>
        <input
          id="stay-checkin"
          name="checkin"
          type="date"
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
      <div className="field">
        <label htmlFor="stay-checkout">Check-out</label>
        <input
          id="stay-checkout"
          name="checkout"
          type="date"
          min={checkin ? addDaysISO(checkin, 1) : today ? addDaysISO(today, 1) : undefined}
          max={checkin ? addDaysISO(checkin, MAX_NIGHTS) : undefined}
          value={checkout}
          onChange={e => setCheckout(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="stay-guests">Guests</label>
        <select id="stay-guests" name="guests" defaultValue="2">
          {GUEST_OPTIONS.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <button className="btn btn-solid" type="submit" data-reserve-cta>
        See rates
      </button>
    </form>
  );
}
