"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Minus, Plus } from "lucide-react";
import ContactActions from "@/components/layout/ContactActions";
import { RoomRate } from "@/components/rooms/RoomRate";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDaysISO, dateError, hotelToday, MAX_DAYS_AHEAD, MAX_NIGHTS } from "@/lib/reservation";
import { REQUEST_COPY, replyPromise } from "@/lib/request-copy";
import { stayEstimate } from "@/lib/rooms";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

const subscribeToNothing = () => () => {};
const MAX_GUESTS = 20,
  MAX_ROOMS = 10;

/** "8 Jan" for an ISO date. */
const shortDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

/**
 * A − count + control. The count travels in a hidden field, so the form sends it without JavaScript too. Shared with
 * the dining page's table request panel (`idPrefix` keeps its ids apart).
 */
export function Stepper({
  name,
  label,
  noun,
  value,
  min,
  max,
  onChange,
  idPrefix = "room-panel-",
}: {
  name: string;
  label: string;
  /** "guests", "rooms": the buttons say "Fewer guests" and "More guests". */
  noun: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  idPrefix?: string;
}) {
  const id = idPrefix + name;
  return (
    <div role="group" aria-labelledby={id} className="grid gap-1.5">
      <span id={id} className="eyebrow text-muted-foreground">
        {label}
      </span>
      <div className="flex items-center justify-between rounded-sm border border-input bg-background px-1.5 py-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-9"
          aria-label={"Fewer " + noun}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <Minus aria-hidden="true" className="size-4" />
        </Button>
        <output aria-live="polite" className="num font-label text-base font-semibold">
          {value}
        </output>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="size-9"
          aria-label={"More " + noun}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

/**
 * The room page's request panel: the rate, the stay (dates, guests, rooms) and "Request this room", which opens
 * /book with all of it filled in (/book?room=…&checkin=…&checkout=…&guests=…&rooms=…). A plain GET form, so it works
 * before scripts load; /book checks everything again and asks for whatever is missing. Nothing is booked here.
 *
 * With dates chosen it shows the room charge for the stay before GST, worked out as /book does (`stayEstimate`), and
 * never a GST amount. A date the request can't use shows why and holds the button back. The button is the view's one
 * filled button (`data-reserve-cta`: the phone bar's own steps aside while it is on screen).
 */
export default function RoomRequestPanel({
  room,
  responseTime,
  className,
}: {
  room: Room;
  responseTime: string;
  className?: string;
}) {
  // Today in hotel time, read after hydration so a page cached overnight never offers yesterday.
  const today = useSyncExternalStore(subscribeToNothing, hotelToday, () => "");
  const [checkin, setCheckin] = useState("");
  const [checkout, setCheckout] = useState("");
  const [guests, setGuests] = useState(2);
  const [rooms, setRooms] = useState(1);
  // The dates are uncontrolled, so a date typed before the page's scripts load is kept (a controlled input would be
  // reset to the empty state when they load) and picked up here.
  const checkinField = useRef<HTMLInputElement>(null);
  const checkoutField = useRef<HTMLInputElement>(null);
  /** Check-in changed: suggest one night, the most common stay, unless a later check-out is already chosen. */
  function chooseCheckin(next: string, currentCheckout: string) {
    setCheckin(next);
    if (next && (!currentCheckout || currentCheckout <= next)) {
      const suggested = addDaysISO(next, 1);
      if (checkoutField.current) checkoutField.current.value = suggested;
      setCheckout(suggested);
    }
  }
  useEffect(() => {
    const typedOut = checkoutField.current?.value ?? "";
    if (typedOut) setCheckout(typedOut);
    const typedIn = checkinField.current?.value ?? "";
    if (typedIn) chooseCheckin(typedIn, typedOut);
    // Once, on load: later changes come through onChange.
  }, []);
  // Errors wait for both dates (check-out is suggested as soon as check-in is chosen).
  const error = checkin && checkout ? dateError(checkin, checkout, true) : "";
  const estimate = error ? null : stayEstimate(room, { checkin, checkout, rooms, guests });
  const message = `Hello, I'd like to ask about the ${room.name}.`;
  const reply = replyPromise(responseTime);
  return (
    <form
      action="/book"
      method="get"
      aria-label="Request this room"
      className={cn(
        "grid gap-5 rounded-sm border bg-card p-6 shadow-[0_24px_60px_-34px_rgb(var(--shadow-rgb)/0.45)] max-sm:p-5",
        className,
      )}
    >
      <input type="hidden" name="room" value={room.slug} />
      <RoomRate room={room} className="text-4xl [&_.num]:font-heading" />
      {/* The dates side by side, one above the other on the narrowest phones, where "dd-mm-yyyy" no longer fits. */}
      <div className="grid grid-cols-2 gap-3 max-[24rem]:grid-cols-1">
        <div className="grid gap-1.5">
          <Label htmlFor="room-panel-checkin" className="eyebrow text-muted-foreground">
            Check-in
          </Label>
          <Input
            id="room-panel-checkin"
            name="checkin"
            type="date"
            min={today || undefined}
            max={today ? addDaysISO(today, MAX_DAYS_AHEAD) : undefined}
            ref={checkinField}
            className="px-3"
            onChange={e => chooseCheckin(e.target.value, checkout)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="room-panel-checkout" className="eyebrow text-muted-foreground">
            Check-out
          </Label>
          <Input
            id="room-panel-checkout"
            name="checkout"
            type="date"
            min={checkin ? addDaysISO(checkin, 1) : today ? addDaysISO(today, 1) : undefined}
            max={checkin ? addDaysISO(checkin, MAX_NIGHTS) : undefined}
            ref={checkoutField}
            className="px-3"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? "room-panel-error" : undefined}
            onChange={e => setCheckout(e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stepper
          name="guests"
          label="Guests"
          noun="guests"
          value={guests}
          min={Math.max(1, rooms)}
          max={MAX_GUESTS}
          onChange={setGuests}
        />
        <Stepper
          name="rooms"
          label="Rooms"
          noun="rooms"
          value={rooms}
          min={1}
          max={MAX_ROOMS}
          onChange={next => {
            setRooms(next);
            // Every room needs a guest.
            if (guests < next) setGuests(next);
          }}
        />
      </div>

      <div aria-live="polite" className="min-h-[4.5rem] border-t pt-4 text-sm">
        {error ? (
          <p id="room-panel-error" className="m-0 font-semibold text-destructive">
            {error}
          </p>
        ) : estimate ? (
          <div className="room-estimate grid gap-1">
            <p className="m-0 flex justify-between gap-4 text-muted-foreground">
              <span>
                {shortDate(checkin)} – {shortDate(checkout)}
              </span>
              <span>
                {estimate.nights} night{estimate.nights === 1 ? "" : "s"}
              </span>
            </p>
            <p className="m-0 flex items-baseline justify-between gap-4 text-base">
              <span>Room charge</span>
              <span className="num font-heading text-xl">
                {rupees(estimate.total)}{" "}
                <small className="font-sans text-xs text-muted-foreground">{REQUEST_COPY.plusGst}</small>
              </span>
            </p>
            <p className="m-0 text-xs text-muted-foreground">{REQUEST_COPY.estimateNote}</p>
          </div>
        ) : (
          <p className="m-0 text-muted-foreground">
            {checkin && checkout
              ? "We'll confirm the rate for your stay when we reply."
              : "Choose your dates to see an estimate for your stay."}
          </p>
        )}
      </div>

      <Button type="submit" variant="cta" size="lg" className="w-full" data-reserve-cta disabled={!!error}>
        Request this room
        <Icon name="arrow-right" className="m-nudge" />
      </Button>

      <p className="m-0 flex gap-2.5 text-sm text-muted-foreground">
        <span aria-hidden="true" className="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-champagne" />
        <span>
          We check availability for your dates and reply. {REQUEST_COPY.notHeld}
          {reply && " " + reply + "."}
        </span>
      </p>
      <div className="grid gap-3 border-t pt-4">
        <p className="eyebrow m-0 text-muted-foreground">Prefer to talk?</p>
        <ContactActions message={message} className="gap-x-3 [&>*]:flex-1" />
      </div>
    </form>
  );
}
