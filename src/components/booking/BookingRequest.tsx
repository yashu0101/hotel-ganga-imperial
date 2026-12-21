"use client";
import { startTransition, useCallback, useEffect, useState, useSyncExternalStore, FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, CircleAlert } from "lucide-react";
import RequestReceipt, {
  CHOICE_LABEL,
  WHEN_LABEL,
  choiceText,
  nightsBetween,
  whenText,
  type ReceiptDetails,
  type RequestKind as Kind,
} from "@/components/booking/RequestReceipt";
import HeaderBar from "@/components/layout/HeaderBar";
import PageTransition from "@/components/layout/PageTransition";
import type { HeaderMenu } from "@/lib/navigation";
import ContactActions from "@/components/layout/ContactActions";
import RestaurantPlaceholder from "@/components/home/RestaurantPlaceholder";
import { roomImageLabel } from "@/components/rooms/RoomRate";
import SummaryList from "@/components/booking/SummaryList";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { PHOTOS, SITE_CONFIG } from "@/lib/config";
import { findRoom } from "@/lib/hotel-content";
import {
  addDaysISO,
  ANY_ROOM,
  capacityGuests,
  displayDate,
  hotelToday,
  dateError,
  emailError,
  HALL_PREFIX,
  MAX_DAYS_AHEAD,
  MAX_NIGHTS,
  phoneError,
  PHONE_MAX_LENGTH,
  prefillFromLink,
  rateParts,
  stayRates,
  type RateLine,
} from "@/lib/reservation";
import { REQUEST_COPY } from "@/lib/request-copy";
import type { Room, BanquetPackage, Hall } from "@/lib/types";
import Icon from "@/components/ui/icon";

const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "room", label: "A room", hint: "Stay one night or more" },
  { value: "banquet", label: "A banquet", hint: "Weddings, parties and gatherings" },
  { value: "dining", label: "Dining", hint: "A table or a group meal (up to 20 guests)" },
];
// No photo of the restaurant yet (the stock one showed a bar): dining shows a placeholder instead.
const KIND_PHOTO = { room: PHOTOS.exterior, banquet: PHOTOS.banquet, dining: null } satisfies Record<Kind, unknown>;
const CONTACT_MESSAGE = "Hello, I would like to ask about a reservation at Hotel Ganga Imperial.";
const SPECIAL_REQUESTS_MAX = 500;
const COUPON_MAX = 30;
const inr = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
/** "₹5,500 double × 2", or "(1 single × ₹5,000 + 1 double × ₹5,500)" when the rooms are charged differently. */
const rateLines = (lines: RateLine[]) =>
  lines.length === 1
    ? `${inr(lines[0].rate)}${lines[0].occupancy ? " " + lines[0].occupancy : ""} × ${lines[0].count}`
    : "(" + lines.map(l => `${l.count} ${l.occupancy} × ${inr(l.rate)}`).join(" + ") + ")";

/* Shared class lists. Every label sits 8px above its control; fields and cards sit 16px apart. */
const FIELD = "grid min-w-0 gap-2";
const FIELD_ROW = "grid items-start gap-4 sm:grid-cols-2";
const FIELD_HELP = "text-xs text-muted-foreground";
/** "optional" after a label, a word space away (its Label has gap-1). */
const OPTIONAL = "font-normal text-muted-foreground";
const FIELDSET = "m-0 grid min-w-0 gap-6 border-0 p-0";
/* Motion (src/app/motion.css): the form answers what the guest does and shows what changed. Nothing delays typing,
   focus or sending, and no field moves while the guest uses it: fields only fade, and only messages and summary
   values travel (4px). All of it is tw-animate-css under motion-safe, or motion.css, so reduced motion shows it at once. */
/** Something that appears after the guest acts (a field's error, the estimate): fades in and drops 4px into place. */
const APPEAR = "fade-in slide-in-from-top-1 animation-duration-300 ease-out motion-safe:animate-in";
/** A summary value that just changed: its element is keyed by the value, so it fades and rises 4px on every change.
 * Needs a block-level box (a grid item or `block`) to move; inline it only fades. */
const CHANGED = "fade-in slide-in-from-bottom-1 animation-duration-500 ease-out motion-safe:animate-in";
/** Choices that arrive or change in place (the room, hall and package cards; the title when the request type
 * changes): a fade only, so nothing under the pointer moves. */
const FADE_IN = "fade-in animation-duration-500 ease-out motion-safe:animate-in";
/** Choice cards and the request-type toggles: the chosen state eases in, and hover deepens the border and adds a soft
 * shadow (no lift: a control never moves under the pointer). */
const CHOICE_EASE =
  "transition-[border-color,background-color,box-shadow,outline-color] duration-300 ease-out hover:shadow-sm";
/* Every chosen card and toggle looks the same: the selected tint, the brand border doubled by an inset ring (so
   nothing moves when it is chosen) and a check in the corner (CheckMark). */
/** Room, hall and package cards: the whole card is the radio button (see CHOICE_RADIO). `group` lets a thumbnail
 * zoom (.m-zoom) on hover and keyboard focus. */
const CHOICE_CARD = cn(
  "group group/choice relative flex min-h-18 cursor-pointer items-center gap-3 rounded-sm border bg-card py-3 pr-10 pl-3 outline-transparent hover:border-input has-checked:border-brand has-checked:bg-accent has-checked:inset-ring-1 has-checked:inset-ring-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
  CHOICE_EASE,
  FADE_IN,
);
/** The radio covers its card, invisibly: a click anywhere lands on it, and it stays in the form and the accessibility
 * tree. The card shows the choice. */
const CHOICE_RADIO = "absolute inset-0 m-0 size-full cursor-pointer opacity-0";
const STEP_BUTTON = "border-input bg-card focus-visible:relative focus-visible:z-1 aria-disabled:text-muted-foreground";

type Selection = { type: Kind; choice: string };
/** A room request starts on "Any room type" (the hotel suggests one) unless a link names a room. */
const defaultChoice = (type: Kind) =>
  type === "room" ? ANY_ROOM : type === "banquet" ? "Banquet hall" : "Dining enquiry";
/**
 * Falls back to the default choice when the wanted one is not (or no longer) on offer. Rooms are chosen by slug;
 * a link with an older slug or a room name (links made before rooms had their own address) still finds the room.
 */
function keepValid(wanted: Selection, rooms: Room[], packages: BanquetPackage[], halls: Hall[]): Selection {
  if (wanted.type === "room") {
    const room = wanted.choice === ANY_ROOM ? undefined : findRoom(rooms, wanted.choice);
    return { type: "room", choice: room ? room.slug : ANY_ROOM };
  }
  const options =
    wanted.type === "banquet"
      ? ["Banquet hall", ...halls.map(h => HALL_PREFIX + h.name), ...packages.map(p => "Banquet - " + p.name)]
      : ["Dining enquiry"];
  return options.includes(wanted.choice) ? wanted : { type: wanted.type, choice: defaultChoice(wanted.type) };
}
/** What a link such as /book?type=banquet&package=…, /book?type=banquet&hall=<slug> or /book?offer=…&code=… asks for. */
function parseLink(search: string) {
  const q = new URLSearchParams(search);
  const linked = q.get("type");
  const type: Kind = linked === "banquet" || linked === "dining" ? linked : "room";
  const choice = (type === "room" ? q.get("room") : type === "banquet" ? q.get("package") : "") || "";
  return {
    type,
    choice,
    /** A hall's address: the hall is chosen once the halls have loaded, if it is still offered. */
    hall: type === "banquet" ? (q.get("hall") || "").trim() : "",
    offer: (q.get("offer") || "").trim().slice(0, 120),
    code: (q.get("code") || "").trim().toUpperCase().slice(0, COUPON_MAX),
    /** Dates, guests and rooms from the home dates bar, each only when the form would accept it. */
    ...prefillFromLink(search, hotelToday()),
  };
}
// The query string, read without an effect. On the server and during hydration it is the one the page received.
const subscribeToNothing = () => () => {};
const useSearch = (initialSearch: string) =>
  useSyncExternalStore(
    subscribeToNothing,
    () => window.location.search,
    () => initialSearch,
  );

function Stepper({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  // What the guest is typing. Only whole numbers inside the range reach the form (and the estimate).
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const typed = draft === null ? value : Number(draft);
  const outOfRange = draft !== null && (draft === "" || !Number.isInteger(typed) || typed < min || typed > max);
  const step = (by: number) => {
    setDraft(null);
    const next = clamp(value + by);
    if (next !== value) onChange(next);
  };
  return (
    <div className={FIELD}>
      <Label htmlFor={id}>{label}</Label>
      {/* − [n] +, joined into one control. */}
      <div className="grid grid-cols-[3rem_minmax(0,1fr)_3rem]">
        {/* aria-disabled rather than disabled, so keyboard focus stays on the button at the limit. */}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(STEP_BUTTON, "rounded-r-none")}
          aria-label={"Fewer: " + label}
          aria-disabled={value <= min}
          onClick={() => step(-1)}
        >
          <Icon name="minus" />
        </Button>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          required
          aria-invalid={outOfRange || undefined}
          aria-describedby={outOfRange ? id + "-error" : undefined}
          value={draft ?? String(value)}
          onChange={e => {
            const text = e.target.value;
            const n = Number(text);
            setDraft(text);
            if (text !== "" && Number.isInteger(n) && n >= min && n <= max) onChange(n);
          }}
          onBlur={() => {
            if (draft === null) return;
            const n = Number(draft);
            if (draft !== "" && Number.isFinite(n)) onChange(clamp(Math.round(n)));
            setDraft(null);
          }}
          // The buttons replace the browser's spin arrows.
          className="rounded-none border-x-0 text-center font-label font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn(STEP_BUTTON, "rounded-l-none")}
          aria-label={"More: " + label}
          aria-disabled={value >= max}
          onClick={() => step(1)}
        >
          <Icon name="plus" />
        </Button>
      </div>
      {outOfRange && (
        <FieldError id={id + "-error"}>
          Please enter a number from {min} to {max}.
        </FieldError>
      )}
    </div>
  );
}

/** A field's problem, under it: the error colour and an alert icon, so it never relies on colour alone. */
function FieldError({ id, alert = false, children }: { id: string; alert?: boolean; children: React.ReactNode }) {
  return (
    <small
      id={id}
      role={alert ? "alert" : undefined}
      className={cn("flex gap-2 text-xs font-semibold text-error", APPEAR)}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={2.5} />
      {children}
    </small>
  );
}

/** A form step's heading: its number in a ring, then the words. The ring sits on the first line when it wraps. */
function Legend({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <legend className="mb-6 flex items-start gap-3 p-0 font-heading text-xl font-medium">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full border border-brand font-label text-sm leading-none font-semibold text-brand"
      >
        {step}
      </span>{" "}
      {children}
    </legend>
  );
}

/** The chosen card's check, top right: shown when its card's radio is checked, or its toggle button is pressed.
 * Each time it is shown the badge settles in from half size and the tick is drawn (.m-tick). */
function CheckMark() {
  return (
    <span
      aria-hidden="true"
      className="absolute top-3 right-3 hidden size-5 place-items-center rounded-full bg-brand text-card zoom-in-50 fade-in animation-duration-300 ease-out group-has-checked/choice:grid group-aria-pressed/kind:grid motion-safe:animate-in"
    >
      <Check className="m-tick size-3.5" strokeWidth={3} />
    </span>
  );
}

export default function BookingRequest({
  initialSearch,
  responseTime = "",
  menu = null,
}: {
  initialSearch: string;
  /** The hotel's published reply window, shown on the receipt once staff set it. */
  responseTime?: string;
  /** What the navbar's menu counts, loaded by the page on the server. */
  menu?: HeaderMenu | null;
}) {
  const [rooms, setRooms] = useState<Room[]>(SITE_CONFIG.rooms);
  const [packages, setPackages] = useState<BanquetPackage[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  // The link only provides defaults. Anything the guest picks is kept in state and always wins,
  // including when the room, hall and package lists finish loading.
  const link = parseLink(useSearch(initialSearch));
  const linkedHall = link.hall ? halls.find(h => h.slug === link.hall) : undefined;
  const [picked, setPicked] = useState<Selection | null>(null);
  const { type, choice } = keepValid(
    picked ?? {
      type: link.type,
      choice: link.choice || (linkedHall ? HALL_PREFIX + linkedHall.name : "") || defaultChoice(link.type),
    },
    rooms,
    packages,
    halls,
  );
  const [datesPicked, setDates] = useState<{ checkin: string; checkout: string } | null>(null);
  // A meal is on one day: dining has no end date (one picked for a stay or a banquet comes back on switching).
  const checkin = datesPicked?.checkin ?? link.checkin,
    checkout = type === "dining" ? "" : (datesPicked?.checkout ?? link.checkout);
  const [guestsPicked, setGuests] = useState<number | null>(null);
  // A party size from the dates bar applies to rooms and dining (up to 20); a banquet starts at 50.
  const guests = guestsPicked ?? (type === "banquet" ? 50 : (link.guests ?? 2));
  const [roomsPicked, setRoomsRequested] = useState<number | null>(null);
  const roomsRequested = roomsPicked ?? link.rooms ?? 1;
  const [notePicked, setSpecialRequests] = useState<string | null>(null);
  // An offer with a code fills in the code; one without a code is mentioned in the note instead.
  const specialRequests =
    notePicked ?? (link.offer && !link.code ? "I would like to ask about the offer: " + link.offer : "");
  const [codePicked, setCouponCode] = useState<string | null>(null);
  const couponCode = codePicked ?? link.code;
  const [couponProblem, setCouponProblem] = useState("");
  // The offer code field starts open when a link brought a code; after that it is open as the guest leaves it.
  const [codeOpenPicked, setCodeOpen] = useState<boolean | null>(null);
  const codeOpen = codeOpenPicked ?? Boolean(link.code);
  const [receipt, setReceipt] = useState<ReceiptDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dateProblem, setDateProblem] = useState("");
  const [nameProblem, setNameProblem] = useState("");
  const [phoneProblem, setPhoneProblem] = useState("");
  const [emailProblem, setEmailProblem] = useState("");
  const [sendFailed, setSendFailed] = useState(false);
  const [reference, setReference] = useState("");
  const [options, setOptions] = useState<"loading" | "ready" | "failed">("loading");

  const loadOptions = useCallback(() => {
    const json = (r: Response) => {
      if (!r.ok) throw Error();
      return r.json();
    };
    Promise.all([fetch("/api/rooms").then(json), fetch("/api/banquet").then(json), fetch("/api/halls").then(json)])
      .then(([rs, ps, hs]) => {
        setRooms((rs as Room[]).filter(r => !r.hidden));
        setPackages((ps as BanquetPackage[]).filter(p => p.active));
        setHalls((hs as Hall[]).filter(h => h.active));
        setOptions("ready");
      })
      .catch(() => setOptions("failed"));
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const room = type === "room" ? rooms.find(r => r.slug === choice) : undefined;
  // The banquet choices, each checked against the party size: a hall or package that takes fewer guests says so.
  const banquetChoices = [
    {
      value: "Banquet hall",
      id: "any",
      name: "Not sure yet",
      detail: "We'll help you choose a hall or package",
      capacity: null,
    },
    ...halls.map(h => ({
      value: HALL_PREFIX + h.name,
      id: "hall-" + h.slug,
      name: h.name,
      detail: [h.capacity, h.location].filter(Boolean).join(" · "),
      capacity: capacityGuests(h.capacity),
    })),
    ...packages.map(p => ({
      value: "Banquet - " + p.name,
      id: "package-" + p.id,
      name: p.name,
      // "+ GST", as every price on the site says it; an example price says so here too, as it does on the packages
      // page. Without a price, "Price on request", as on the packages page.
      detail: [p.capacity, p.price ? p.price + " + GST" + (p.sample ? " (example price)" : "") : "Price on request"]
        .filter(Boolean)
        .join(" · "),
      capacity: capacityGuests(p.capacity),
    })),
  ].map(c => ({ ...c, tooSmall: c.capacity !== null && guests > c.capacity }));
  const chosenTooSmall = type === "banquet" ? banquetChoices.find(c => c.value === choice && c.tooSmall) : undefined;
  const hall = type === "banquet" ? halls.find(h => HALL_PREFIX + h.name === choice) : undefined;
  // Single or double occupancy follows the party size: guests beyond one per room fill rooms as doubles.
  const estimate = room ? stayRates(room, roomsRequested, guests) : null;
  const nights = nightsBetween(checkin, checkout);
  // The slip's disclosure names what the picture is: a drawing is a "Room illustration", not a photo.
  const photo = room
    ? { src: room.image, alt: room.name, label: roomImageLabel(room) }
    : hall
      ? { src: hall.image, alt: hall.name, label: hall.sample ? "Representative photo" : "" }
      : type !== "dining"
        ? {
            src: KIND_PHOTO[type].src,
            alt: KIND_PHOTO[type].caption,
            label: KIND_PHOTO[type].sample ? "Representative photo" : "",
          }
        : null;
  const choiceLabel = room
    ? room.name
    : hall
      ? hall.name
      : type === "dining"
        ? choiceText("Dining enquiry")
        : type === "room"
          ? "Any room type"
          : choiceText(choice.replace(/^Banquet - /, ""));
  const dateText = !checkin
    ? type === "room"
      ? "Choose your dates"
      : "Choose a date"
    : whenText(type, checkin, checkout) + (type === "room" && !checkout ? ", check-out to choose" : "");
  const specialLeft = SPECIAL_REQUESTS_MAX - specialRequests.length;
  // "Sat, 20 Dec to Mon, 22 Dec, 2 nights" under the dates, so the guest can check the days of the week.
  const datesLine = checkin
    ? displayDate(checkin, false) +
      (checkout ? " to " + displayDate(checkout, false) : "") +
      (type === "room" && nights > 0 ? `, ${nights} night${nights === 1 ? "" : "s"}` : "")
    : "";
  // The estimate for the stay, before GST: the page says "+ GST" beside it and never works the GST out (the hotel
  // asked, 17 December 2026, for no GST rate or amount on the site).
  const estimateNights = nights > 0 ? nights : 1;
  const subtotal = estimate ? estimate.perNight * estimateNights : 0;
  // The phone summary bar: what the guest has chosen so far, then the button.
  const summary = [
    type === "room" && nights > 0
      ? `${nights} night${nights === 1 ? "" : "s"}`
      : checkin
        ? displayDate(checkin, false)
        : "",
    // "2 nights, about ₹8,000 + GST": the estimate is indicative.
    estimate && nights > 0
      ? "about " + inr(subtotal) + " " + REQUEST_COPY.plusGst
      : `${guests} guest${guests === 1 ? "" : "s"}`,
  ].filter(Boolean);

  function choose(next: string) {
    setPicked({ type, choice: next });
  }
  function switchType(value: Kind) {
    setPicked({ type: value, choice: defaultChoice(value) });
    setGuests(value === "banquet" ? 50 : 2);
    setError("");
    setDateProblem("");
    setCouponProblem("");
  }
  function changeDates(nextIn: string, nextOut: string) {
    setDates({ checkin: nextIn, checkout: nextOut });
    // Once an error is showing, re-check as the guest edits so it disappears as soon as the dates are fixed.
    if (dateProblem) setDateProblem(dateError(nextIn, nextOut, type === "room"));
    // The offer's conditions depend on the dates, so an old code error no longer applies.
    setCouponProblem("");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSendFailed(false);
    const values = new FormData(e.currentTarget);
    const guestName = String(values.get("name") || "");
    const mobile = String(values.get("mobile") || "");
    const dates = dateError(checkin, checkout, type === "room");
    const nameIssue = guestName.trim() ? "" : "Please enter your full name.";
    const phone = phoneError(mobile);
    const emailIssue = emailError(values.get("email"));
    setDateProblem(dates);
    setNameProblem(nameIssue);
    setPhoneProblem(phone);
    setEmailProblem(emailIssue);
    if (dates || nameIssue || phone || emailIssue) {
      // Focus the first field that needs attention, in reading order.
      const target = dates
        ? dateError(checkin, "", false)
          ? "arrival"
          : "departure"
        : nameIssue
          ? "name"
          : phone
            ? "mobile"
            : "email";
      document.getElementById(target)?.focus();
      return;
    }
    setBusy(true);
    try {
      const note = specialRequests.trim().slice(0, SPECIAL_REQUESTS_MAX);
      const res = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: guestName.trim(),
          mobile,
          email: values.get("email"),
          // The id ties the request to the room even if staff rename it; the name records what the guest saw.
          roomType: room ? room.name : choice,
          roomId: room?.id,
          checkin,
          checkout,
          guests,
          roomsRequested: type === "room" ? roomsRequested : 0,
          specialRequests: note,
          website: values.get("website"),
          couponCode: couponCode.trim(),
        }),
      }).catch(() => null);
      if (!res) {
        setSendFailed(true);
        throw Error("Your request could not be sent. Please check your internet connection and try again.");
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Validation problems are fixable in the form; anything else gets a direct-contact fallback.
        setSendFailed(res.status !== 400);
        if (res.status === 400 && data.field === "couponCode") {
          // Shown under the code field only, not as well in the side panel.
          setCouponProblem(data.error || "Please check the offer code.");
          setCodeOpen(true);
          const field = document.getElementById("coupon-code");
          const fold = field?.closest("details");
          if (fold) fold.open = true;
          field?.focus();
          return;
        }
        throw Error(data.error || "Sorry, your request could not be sent. Please try again.");
      }
      // A transition, so the form hands over to the receipt as one page leaving and the next arriving
      // (PageTransition), instead of a cut.
      const details: ReceiptDetails = {
        kind: type,
        name: guestName.trim(),
        preference: choiceLabel,
        checkin,
        checkout,
        guests,
        rooms: type === "room" ? roomsRequested : 0,
        specialRequests: note,
        hasEmail: !!String(values.get("email") || "").trim(),
        coupon: data.coupon
          ? `${data.coupon.code} (${data.coupon.title}). We'll check the offer's terms when we confirm your rate.`
          : "",
      };
      startTransition(() => {
        setReceipt(details);
        setReference(data.reference);
      });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sorry, your request could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background print:bg-white print:text-black">
      {/* The site's one navbar, without a reservation button: this is where it leads. */}
      <HeaderBar reserve={null} menu={menu} />
      {reference && receipt ? (
        <PageTransition key="receipt">
          <main className="px-gutter pt-12 pb-section">
            <RequestReceipt reference={reference} details={receipt} responseTime={responseTime} />
          </main>
        </PageTransition>
      ) : (
        // Form and summary side by side from 901px (the summary column 320–400px wide); one column below, where the
        // summary bar at the foot of the screen takes over the send button, so the page ends at the bar.
        <PageTransition key="form">
          <main className="mx-auto grid w-full max-w-page grid-cols-1 gap-12 px-gutter pt-12 pb-section max-md:pt-8 max-md:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:gap-16">
            {/* The page opens in reading order (motion.css .m-enter, CSS only, so it plays on first paint): the title,
              the lede and the three request types rise in; the form itself only fades, so no field moves. */}
            <section className="min-w-0" aria-labelledby="book-title">
              <h1 id="book-title" className="m-enter mb-3 text-4xl">
                {/* Keyed by the request type, so a new title fades in when the guest switches. */}
                <span key={type} className={FADE_IN}>
                  {type === "banquet"
                    ? "Plan your banquet"
                    : type === "dining"
                      ? "Plan a meal with us"
                      : "Plan your stay"}
                </span>
              </h1>
              <p className="m-enter mb-6 max-w-measure text-base text-muted-foreground [--enter-i:1]">
                Tell us what you have in mind and we&apos;ll reply with availability and the price.{" "}
                {REQUEST_COPY.noPayment}
              </p>
              <div
                className="mb-12 grid gap-4 max-sm:mb-8 sm:grid-cols-3"
                role="group"
                aria-label="What would you like to plan?"
              >
                {KINDS.map((k, i) => (
                  <button
                    key={k.value}
                    type="button"
                    aria-pressed={type === k.value}
                    onClick={() => switchType(k.value)}
                    style={{ "--enter-i": 2 + i } as React.CSSProperties}
                    className={cn(
                      "group/kind m-enter relative grid min-h-22 cursor-pointer content-start gap-1 rounded-sm border bg-card p-4 text-left text-foreground hover:border-input aria-pressed:border-brand aria-pressed:bg-accent aria-pressed:inset-ring-1 aria-pressed:inset-ring-brand max-sm:min-h-0",
                      CHOICE_EASE,
                    )}
                  >
                    <strong className="text-base">{k.label}</strong>
                    <span className="text-xs text-muted-foreground">{k.hint}</span>
                    <CheckMark />
                  </button>
                ))}
              </div>
              <form id="booking-form" className="m-enter-fade grid gap-12 [--enter-i:4]" onSubmit={submit}>
                {/* Spam trap: hidden from guests and screen readers; only bots fill it in. */}
                <div className="absolute -left-[10000px] size-px overflow-hidden" aria-hidden="true">
                  <label htmlFor="website">Website</label>
                  <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
                </div>
                <fieldset className={FIELDSET}>
                  <Legend step={1}>{type === "room" ? "Your stay" : "Your plans"}</Legend>
                  <div className="grid gap-2">
                    <div className={FIELD_ROW}>
                      <div className={FIELD}>
                        <Label htmlFor="arrival">
                          {type === "room" ? "Check-in" : type === "dining" ? "Date" : "Event date"}
                        </Label>
                        <Input
                          id="arrival"
                          type="date"
                          min={hotelToday()}
                          max={addDaysISO(hotelToday(), MAX_DAYS_AHEAD)}
                          required
                          aria-invalid={Boolean(dateProblem) || undefined}
                          aria-describedby={dateProblem ? "date-error" : undefined}
                          value={checkin}
                          onChange={e => {
                            const next = e.target.value;
                            // A stay needs a check-out: suggest one night unless a later one is already chosen.
                            const out =
                              type === "room" && next && (!checkout || checkout <= next)
                                ? addDaysISO(next, 1)
                                : checkout;
                            changeDates(next, out);
                          }}
                        />
                      </div>
                      {type !== "dining" && (
                        <div className={FIELD}>
                          <Label htmlFor="departure">{type === "room" ? "Check-out" : "End date (optional)"}</Label>
                          <Input
                            id="departure"
                            type="date"
                            min={addDaysISO(checkin || hotelToday(), 1)}
                            max={addDaysISO(checkin || hotelToday(), MAX_NIGHTS)}
                            required={type === "room"}
                            aria-invalid={Boolean(dateProblem) || undefined}
                            aria-describedby={dateProblem ? "date-error" : undefined}
                            value={checkout}
                            onChange={e => changeDates(checkin, e.target.value)}
                          />
                        </div>
                      )}
                    </div>
                    {datesLine && !dateProblem && (
                      <p
                        className="dates-line m-0 text-sm text-muted-foreground tabular-nums lining-nums"
                        aria-live="polite"
                      >
                        {/* The live region stays; only its text is replaced (and fades in) when the dates change. */}
                        <span key={datesLine} className={FADE_IN}>
                          {datesLine}
                        </span>
                      </p>
                    )}
                    {dateProblem && (
                      <FieldError id="date-error" alert>
                        {dateProblem}
                      </FieldError>
                    )}
                  </div>

                  {/* How many come, before which room, hall or package: the choices below are checked against it. */}
                  <div className={FIELD_ROW}>
                    {type === "room" && (
                      <Stepper
                        id="rooms-requested"
                        label="Rooms"
                        value={roomsRequested}
                        min={1}
                        max={10}
                        onChange={setRoomsRequested}
                      />
                    )}
                    <Stepper
                      id="guests"
                      label="Number of guests"
                      value={guests}
                      min={1}
                      max={type === "banquet" ? 300 : 20}
                      onChange={setGuests}
                    />
                  </div>

                  {type === "room" && (
                    <div className={cn("grid gap-2", FADE_IN)} role="radiogroup" aria-labelledby="room-choice-label">
                      <p id="room-choice-label" className="m-0 font-label text-sm font-semibold">
                        Room preference
                      </p>
                      <div className="room-choices grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <label className={cn(CHOICE_CARD, "col-span-full min-h-16 pl-4")}>
                          <input
                            type="radio"
                            name="roomChoice"
                            value={ANY_ROOM}
                            checked={choice === ANY_ROOM}
                            onChange={() => choose(ANY_ROOM)}
                            required
                            className={CHOICE_RADIO}
                          />
                          <span className="grid min-w-0 gap-1">
                            <strong className="text-sm">Any room type</strong>
                            <small className="text-xs text-muted-foreground">
                              We&apos;ll suggest the best room for your group
                            </small>
                          </span>
                          <CheckMark />
                        </label>
                        {rooms.map(r => (
                          <label key={r.slug} className={CHOICE_CARD}>
                            <input
                              type="radio"
                              name="roomChoice"
                              value={r.slug}
                              checked={choice === r.slug}
                              onChange={() => choose(r.slug)}
                              required
                              className={CHOICE_RADIO}
                            />
                            {/* Eager: before a room is chosen, a thumbnail can be the largest image on the page. Its
                              frame clips the slow hover zoom (.m-zoom). */}
                            <span className="size-16 shrink-0 overflow-hidden rounded-sm">
                              <Image
                                src={r.image}
                                alt=""
                                width={96}
                                height={96}
                                sizes="72px"
                                loading="eager"
                                className="m-zoom size-full object-cover"
                              />
                            </span>
                            <span className="grid min-w-0 gap-1">
                              <strong className="text-sm">{r.name}</strong>
                              <small className="num text-xs font-normal text-muted-foreground">
                                {/* "₹4,000 per night + GST", as the room cards say it. */}
                                {rateParts(r).length
                                  ? rateParts(r).join(", ") + " " + REQUEST_COPY.perNight
                                  : "Rate on request"}
                              </small>
                            </span>
                            <CheckMark />
                          </label>
                        ))}
                      </div>
                      {/* The thumbnails are too small to carry a label each; the slip names the chosen one. */}
                      {rooms.some(r => r.sample) && (
                        <p className={cn(FIELD_HELP, "m-0")}>Some room photos are representative.</p>
                      )}
                    </div>
                  )}
                  {type === "banquet" && (
                    <div className={cn("grid gap-2", FADE_IN)} role="radiogroup" aria-labelledby="package-choice-label">
                      <p id="package-choice-label" className="m-0 font-label text-sm font-semibold">
                        Hall or package preference
                      </p>
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {banquetChoices.map(p => (
                          <label key={p.value} className={CHOICE_CARD}>
                            <input
                              type="radio"
                              name="packageChoice"
                              value={p.value}
                              checked={choice === p.value}
                              onChange={() => choose(p.value)}
                              aria-describedby={p.tooSmall ? "too-small-" + p.id : undefined}
                              className={CHOICE_RADIO}
                            />
                            <span className="grid min-w-0 gap-1">
                              <strong className="text-sm">{p.name}</strong>
                              {p.detail && <small className="text-xs text-muted-foreground">{p.detail}</small>}
                              {p.tooSmall && (
                                <small
                                  id={"too-small-" + p.id}
                                  className={cn("text-xs font-semibold text-warning", FADE_IN)}
                                >
                                  Holds fewer than {guests} guests
                                </small>
                              )}
                            </span>
                            <CheckMark />
                          </label>
                        ))}
                      </div>
                      {/* Not an error: the request can still be sent, and the hotel suggests what fits. The live
                        region stays in the page so screen readers announce the note when it appears; while
                        empty it cancels the grid gap. */}
                      <div aria-live="polite" className="empty:-mt-2">
                        {chosenTooSmall && (
                          <p className={cn(FIELD_HELP, "m-0", FADE_IN)}>
                            {chosenTooSmall.name} holds up to {chosenTooSmall.capacity} guests, and you have {guests}.
                            Choose another option, or send your request and we&apos;ll suggest what fits.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </fieldset>

                <fieldset className={FIELDSET}>
                  <Legend step={2}>How can we reach you?</Legend>
                  <div className={FIELD}>
                    <Label htmlFor="name">Full name</Label>
                    <Input
                      id="name"
                      name="name"
                      autoComplete="name"
                      maxLength={100}
                      required
                      aria-invalid={Boolean(nameProblem) || undefined}
                      aria-describedby={nameProblem ? "name-error" : undefined}
                      placeholder="First and last name"
                      onChange={e =>
                        nameProblem && setNameProblem(e.target.value.trim() ? "" : "Please enter your full name.")
                      }
                      // The whole hint fits a 360px screen at the smaller size.
                      className="max-xs:placeholder:text-sm"
                    />
                    {nameProblem && (
                      <FieldError id="name-error" alert>
                        {nameProblem}
                      </FieldError>
                    )}
                  </div>
                  <div className={FIELD_ROW}>
                    <div className={FIELD}>
                      <Label htmlFor="mobile">Phone number</Label>
                      <Input
                        id="mobile"
                        name="mobile"
                        type="tel"
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={PHONE_MAX_LENGTH}
                        required
                        aria-invalid={Boolean(phoneProblem) || undefined}
                        aria-describedby={phoneProblem ? "mobile-error mobile-help" : "mobile-help"}
                        placeholder="98765 43210"
                        onChange={e => phoneProblem && setPhoneProblem(phoneError(e.target.value))}
                      />
                      {phoneProblem && (
                        <FieldError id="mobile-error" alert>
                          {phoneProblem}
                        </FieldError>
                      )}
                      <small id="mobile-help" className={FIELD_HELP}>
                        We&apos;ll reply on WhatsApp or by phone. Indian numbers don&apos;t need +91.
                      </small>
                    </div>
                    <div className={FIELD}>
                      <Label htmlFor="email" className="gap-1">
                        Email <span className={OPTIONAL}>optional</span>
                      </Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        maxLength={150}
                        aria-invalid={Boolean(emailProblem) || undefined}
                        aria-describedby={emailProblem ? "email-error email-help" : "email-help"}
                        placeholder="you@example.com"
                        onChange={e => emailProblem && setEmailProblem(emailError(e.target.value))}
                      />
                      {emailProblem && (
                        <FieldError id="email-error" alert>
                          {emailProblem}
                        </FieldError>
                      )}
                      <small id="email-help" className={FIELD_HELP}>
                        Add an email to check your request&apos;s status online.
                      </small>
                    </div>
                  </div>
                </fieldset>

                <fieldset className={FIELDSET}>
                  <Legend step={3}>Anything we should know?</Legend>
                  <div className={FIELD}>
                    <Label htmlFor="special-requests" className="gap-1">
                      Special requests <span className={OPTIONAL}>optional</span>
                    </Label>
                    <Textarea
                      id="special-requests"
                      name="specialRequests"
                      rows={4}
                      maxLength={SPECIAL_REQUESTS_MAX}
                      aria-describedby="special-requests-help special-requests-count"
                      value={specialRequests}
                      onChange={e => setSpecialRequests(e.target.value)}
                      placeholder={
                        type === "room"
                          ? "Early check-in, a quiet room, an extra bed or accessibility needs"
                          : type === "banquet"
                            ? "The occasion, seating, décor or dietary needs"
                            : "The time you'd like, the occasion, seating or dietary needs"
                      }
                    />
                    <div className="flex justify-between gap-4">
                      <small id="special-requests-help" className={FIELD_HELP}>
                        Please do not include card or ID details.
                      </small>
                      <small
                        id="special-requests-count"
                        className={cn(
                          FIELD_HELP,
                          "shrink-0 tabular-nums transition-colors duration-300",
                          specialLeft <= 50 && "font-semibold text-warning",
                        )}
                      >
                        {specialRequests.length} / {SPECIAL_REQUESTS_MAX}
                      </small>
                    </div>
                    {/* Announced only near the limit, so screen readers are not interrupted on every keystroke. */}
                    <p className="sr-only" aria-live="polite">
                      {specialLeft <= 50 ? `${specialLeft} characters left.` : ""}
                    </p>
                  </div>
                  {/* Most guests have no code, so the field stays folded away unless a link brought one. It opens and
                    closes smoothly (.m-details); the field is focusable as soon as it starts to open. */}
                  <details
                    className="group/offer m-details"
                    open={codeOpen}
                    onToggle={e => setCodeOpen(e.currentTarget.open)}
                  >
                    <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold text-brand underline decoration-1 underline-offset-[0.25em] group-open/offer:mb-3 hover:decoration-2 [&::-webkit-details-marker]:hidden">
                      Have an offer code?
                    </summary>
                    <div className={FIELD}>
                      <Label htmlFor="coupon-code" className="gap-1">
                        Offer code <span className={OPTIONAL}>optional</span>
                      </Label>
                      <Input
                        id="coupon-code"
                        name="couponCode"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={COUPON_MAX}
                        aria-invalid={Boolean(couponProblem) || undefined}
                        aria-describedby={couponProblem ? "coupon-code-error coupon-code-help" : "coupon-code-help"}
                        value={couponCode}
                        onChange={e => {
                          setCouponCode(e.target.value.toUpperCase());
                          setCouponProblem("");
                        }}
                        className="uppercase"
                      />
                      {couponProblem && (
                        <FieldError id="coupon-code-error" alert>
                          {couponProblem}
                        </FieldError>
                      )}
                      <small id="coupon-code-help" className={FIELD_HELP}>
                        We&apos;ll check the offer&apos;s dates and conditions when we confirm your rate, and apply it
                        if your stay qualifies.
                      </small>
                    </div>
                  </details>
                </fieldset>
              </form>
            </section>

            <aside className="flex min-w-0 flex-col gap-6" aria-label="Your request">
              {/* On desktop the photo scrolls away and the summary card (and its send button) stays in view beside the
                form until this wrapper ends, just above "Prefer to talk?". The column stretches to the form's length,
                and the wrapper takes the room the column has left. */}
              <div className="flex flex-1 flex-col">
                {/* Keyed by the photo, so a newly chosen room or hall is unveiled from the bottom edge up and settles. */}
                <figure
                  className="slip-photo m-enter-unveil relative m-0 aspect-3/2 overflow-hidden rounded-t-sm border border-b-0 bg-band [--enter-i:1] max-md:hidden"
                  key={photo?.src ?? "restaurant"}
                >
                  {photo ? (
                    <>
                      <Image
                        src={photo.src}
                        alt={photo.alt}
                        width={420}
                        height={280}
                        sizes="(max-width:900px) 100vw, 420px"
                        loading="eager"
                        className="size-full object-cover"
                      />
                      {photo.label && (
                        <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                          {photo.label}
                        </Badge>
                      )}
                    </>
                  ) : (
                    <RestaurantPlaceholder className="aspect-auto size-full" />
                  )}
                </figure>
                <Card className="m-enter gap-4 p-6 [--enter-i:2] md:sticky md:top-[calc(var(--header-h)+--spacing(6))] md:rounded-t-none">
                  <h2 className="text-xl">Your request</h2>
                  {/* Each value is keyed by what it shows, so the one the guest just changed rises into place. */}
                  <SummaryList
                    compact
                    aria-live="polite"
                    rows={[
                      {
                        label: CHOICE_LABEL[type],
                        value: (
                          <span key={choiceLabel} className={cn("block", CHANGED)}>
                            {choiceLabel || "Choose a room"}
                          </span>
                        ),
                      },
                      {
                        label: WHEN_LABEL[type],
                        placeholder: !checkin,
                        value: (
                          <span key={dateText + nights} className={cn("block", CHANGED)}>
                            {dateText}
                            {type === "room" && nights > 0 && (
                              <small className="block text-xs font-normal text-muted-foreground">
                                {nights} night{nights === 1 ? "" : "s"}
                              </small>
                            )}
                          </span>
                        ),
                      },
                      ...(type === "room"
                        ? [
                            {
                              label: "Rooms",
                              value: (
                                <span key={roomsRequested} className={cn("block", CHANGED)}>
                                  {roomsRequested}
                                </span>
                              ),
                            },
                          ]
                        : []),
                      {
                        label: "Guests",
                        value: (
                          <span key={guests} className={cn("block", CHANGED)}>
                            {guests}
                          </span>
                        ),
                      },
                    ]}
                  />
                  {type === "room" && estimate && (
                    <div className={cn("slip-estimate grid gap-1", APPEAR)}>
                      {/* The rate line and the amount are keyed by their text: an updated estimate rises into place. */}
                      <span
                        key={"rate " + rateLines(estimate.lines) + nights}
                        className={cn("text-xs text-muted-foreground tabular-nums lining-nums", CHANGED)}
                      >
                        {rateLines(estimate.lines) +
                          (nights > 0 ? " × " + nights + " night" + (nights === 1 ? "" : "s") : ", per night")}
                      </span>
                      {/* "₹12,000 + GST": the room charge only. The GST is never worked out on the site. */}
                      <strong key={"amount " + subtotal} className={cn("num text-2xl", CHANGED)}>
                        {inr(subtotal)}{" "}
                        <span className="text-sm font-normal text-muted-foreground">{REQUEST_COPY.plusGst}</span>
                      </strong>
                      <small className="text-xs text-muted-foreground">{REQUEST_COPY.estimateNote}</small>
                      {guests > 2 * roomsRequested && (
                        <small className={cn("text-xs text-muted-foreground", APPEAR)}>
                          This estimate allows up to two guests per room. We&apos;ll confirm how many rooms your group
                          needs.
                        </small>
                      )}
                    </div>
                  )}
                  <ul className="m-0 grid list-none gap-2 p-0 text-sm">
                    {REQUEST_COPY.promises.map(promise => (
                      // A champagne dot centred on the first line.
                      <li
                        key={promise}
                        className="flex gap-2 before:mt-[0.55em] before:size-2 before:shrink-0 before:rounded-full before:bg-champagne before:content-['']"
                      >
                        {promise}
                      </li>
                    ))}
                  </ul>
                  {error && (
                    <Alert variant="destructive">
                      <AlertDescription className="gap-2">
                        <p>{error}</p>
                        {sendFailed && (
                          <>
                            <p>You can also call or WhatsApp us:</p>
                            <ContactActions
                              message="Hello, I tried to send a request on your website, but it didn't go through."
                              className="grid gap-2 justify-self-stretch"
                            />
                          </>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                  {options === "failed" && (
                    <Alert id="submit-status" variant="destructive">
                      <AlertDescription className="gap-2">
                        <p>
                          We couldn&apos;t load the latest rooms, halls and packages, so your request can&apos;t be sent
                          just now.
                        </p>
                        <p>
                          <button
                            type="button"
                            className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-brand underline decoration-1 underline-offset-[0.25em] hover:decoration-2"
                            onClick={() => {
                              setOptions("loading");
                              loadOptions();
                            }}
                          >
                            Try again
                          </button>
                          , or call or WhatsApp us:
                        </p>
                        <ContactActions message={CONTACT_MESSAGE} className="grid gap-2 justify-self-stretch" />
                      </AlertDescription>
                    </Alert>
                  )}
                  <Button
                    className="w-full"
                    form="booking-form"
                    disabled={busy || options !== "ready"}
                    aria-describedby={options === "ready" ? undefined : "submit-status"}
                    type="submit"
                  >
                    {busy ? "Sending your request…" : options === "loading" ? "Loading…" : "Send request"}
                  </Button>
                  {options === "loading" && (
                    <p id="submit-status" className="m-0 text-sm text-muted-foreground">
                      Loading the latest rooms, halls and packages. This takes a moment.
                    </p>
                  )}
                  <p className="m-0 text-sm text-muted-foreground">
                    We use your details only to handle your request. See our <Link href="/privacy">privacy notice</Link>{" "}
                    and <Link href="/guest-information">guest policies</Link>.
                  </p>
                </Card>
              </div>
              <Card className="m-enter gap-2 p-6 [--enter-i:3]">
                <h3 className="text-lg">Prefer to talk?</h3>
                <p className="m-0 text-sm text-muted-foreground">Call or WhatsApp us with your dates.</p>
                {/* Two equal buttons side by side (16px side padding, so "Call us" fits the 400px column on one
                  line); full width, stacked, on phones. */}
                <ContactActions message={CONTACT_MESSAGE} className="grid gap-2 *:px-4 sm:grid-cols-2" />
              </Card>
            </aside>
            {/* Phones: what the guest has chosen and the send button stay in reach while they scroll the form. It is the
              last thing in the page, so at the end it rests on the bottom edge. Kept under 72px: the legacy
              html:has(.book-summary-bar) scroll-padding keeps focused fields clear of it. It rises into place as the
              page opens, and each part of the summary rises in again when it changes. */}
            <div className="book-summary-bar night m-enter [--enter-i:2] sticky bottom-0 z-(--z-sticky) -mx-gutter flex items-center justify-between gap-3 border-t border-night-line bg-night px-gutter pt-2 pb-[calc(--spacing(2)+env(safe-area-inset-bottom,0px))] md:hidden print:hidden theme-dark:bg-night-2 theme-dark:shadow-[0_-8px_24px_rgb(var(--shadow-rgb)/0.35)]">
              {/* One line each; the hidden comma keeps it a sentence for screen readers. */}
              <p className="m-0 grid min-w-0 text-sm leading-snug">
                {summary.map((part, i) => (
                  <span key={part} className={cn(i ? "text-xs text-muted-foreground" : "num", CHANGED)}>
                    {i > 0 && <span className="sr-only">, </span>}
                    {part}
                  </span>
                ))}
              </p>
              <Button className="shrink-0" form="booking-form" disabled={busy || options !== "ready"} type="submit">
                {busy ? "Sending…" : "Send request"}
              </Button>
            </div>
          </main>
        </PageTransition>
      )}
    </div>
  );
}
