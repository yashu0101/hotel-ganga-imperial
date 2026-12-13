"use client";
import { useCallback, useEffect, useState, useSyncExternalStore, FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import RequestReceipt, {
  CHOICE_LABEL,
  WHEN_LABEL,
  nightsBetween,
  whenText,
  type ReceiptDetails,
  type RequestKind as Kind,
} from "@/components/RequestReceipt";
import HeaderBar from "@/components/HeaderBar";
import type { HeaderMenu } from "@/lib/navigation";
import ContactActions from "@/components/ContactActions";
import { roomImageLabel } from "@/components/Rooms";
import { PHOTOS, SITE_CONFIG } from "@/lib/config";
import { findRoom } from "@/lib/hotel-content";
import {
  addDaysISO,
  ANY_ROOM,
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
import Icon from "@/components/Icon";

const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "room", label: "A room", hint: "Stay one night or more" },
  { value: "banquet", label: "A celebration", hint: "Weddings, parties and gatherings" },
  { value: "dining", label: "Dining", hint: "A table or a group meal (up to 20 guests)" },
];
const KIND_PHOTO = { room: PHOTOS.exterior, banquet: PHOTOS.banquet, dining: PHOTOS.lounge } satisfies Record<
  Kind,
  unknown
>;
const CONTACT_MESSAGE = "Hello, I would like to ask about a reservation at Hotel Ganga Imperial.";
const SPECIAL_REQUESTS_MAX = 500;
const COUPON_MAX = 30;
const inr = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
/** "₹5,500 double × 2", or "(1 single × ₹5,000 + 1 double × ₹5,500)" when the rooms are charged differently. */
const rateLines = (lines: RateLine[]) =>
  lines.length === 1
    ? `${inr(lines[0].rate)}${lines[0].occupancy ? " " + lines[0].occupancy : ""} × ${lines[0].count}`
    : "(" + lines.map(l => `${l.count} ${l.occupancy} × ${inr(l.rate)}`).join(" + ") + ")";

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
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        {/* aria-disabled rather than disabled, so keyboard focus stays on the button at the limit. */}
        <button type="button" aria-label={"Fewer: " + label} aria-disabled={value <= min} onClick={() => step(-1)}>
          <Icon name="minus" />
        </button>
        <input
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
        />
        <button type="button" aria-label={"More: " + label} aria-disabled={value >= max} onClick={() => step(1)}>
          <Icon name="plus" />
        </button>
      </div>
      {outOfRange && (
        <small id={id + "-error"} className="field-error">
          Enter a whole number from {min} to {max}.
        </small>
      )}
    </div>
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
  /** The navbar's dropdowns, loaded by the page on the server. */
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
  const checkin = datesPicked?.checkin ?? link.checkin,
    checkout = datesPicked?.checkout ?? link.checkout;
  const [guestsPicked, setGuests] = useState<number | null>(null);
  // A party size from the dates bar applies to rooms and dining (up to 20); a celebration starts at 50.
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
  const hall = type === "banquet" ? halls.find(h => HALL_PREFIX + h.name === choice) : undefined;
  // Single or double occupancy follows the party size: guests beyond one per room fill rooms as doubles.
  const estimate = room ? stayRates(room, roomsRequested, guests) : null;
  const nights = nightsBetween(checkin, checkout);
  // The slip's disclosure names what the picture is: a drawing is a "Room illustration", not a photo.
  const photo = room
    ? { src: room.image, alt: room.name, label: roomImageLabel(room) }
    : hall
      ? { src: hall.image, alt: hall.name, label: hall.sample ? "Representative photo" : "" }
      : {
          src: KIND_PHOTO[type].src,
          alt: KIND_PHOTO[type].caption,
          label: KIND_PHOTO[type].sample ? "Representative photo" : "",
        };
  const choiceLabel = room
    ? room.name
    : hall
      ? hall.name
      : type === "dining"
        ? "Dining at the hotel"
        : type === "room"
          ? "Any room type"
          : choice.replace(/^Banquet - /, "");
  const dateText = !checkin
    ? "Choose your dates"
    : whenText(type, checkin, checkout) + (type === "room" && !checkout ? ", check-out to choose" : "");
  const specialLeft = SPECIAL_REQUESTS_MAX - specialRequests.length;
  // "Sat, 20 Dec to Mon, 22 Dec, 2 nights" under the dates, so the guest can check the days of the week.
  const datesLine = checkin
    ? displayDate(checkin, false) +
      (checkout ? " to " + displayDate(checkout, false) : "") +
      (type === "room" && nights > 0 ? `, ${nights} night${nights === 1 ? "" : "s"}` : "")
    : "";
  const total = estimate ? estimate.perNight * (nights > 0 ? nights : 1) : 0;
  // The phone summary bar: what the guest has chosen so far, then the button.
  const summary = [
    type === "room" && nights > 0
      ? `${nights} night${nights === 1 ? "" : "s"}`
      : checkin
        ? displayDate(checkin, false)
        : "",
    estimate && nights > 0 ? inr(total) + " before GST" : `${guests} guest${guests === 1 ? "" : "s"}`,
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
    const nameIssue = guestName.trim() ? "" : "Enter your full name.";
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
        throw Error("We could not reach the hotel website. Check your connection and try again.");
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Validation problems are fixable in the form; anything else gets a direct-contact fallback.
        setSendFailed(res.status !== 400);
        if (res.status === 400 && data.field === "couponCode") {
          // Shown under the code field only, not as well in the side panel.
          setCouponProblem(data.error || "Check the offer code.");
          setCodeOpen(true);
          const field = document.getElementById("coupon-code");
          const fold = field?.closest("details");
          if (fold) fold.open = true;
          field?.focus();
          return;
        }
        throw Error(data.error || "Please try again.");
      }
      setReceipt({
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
          ? `${data.coupon.code} — ${data.coupon.title}. The hotel checks the offer's terms and applies any discount when it confirms your rate.`
          : "",
      });
      setReference(data.reference);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="reservation-page">
      {/* The site's one navbar, without a reservation button: this is where it leads. */}
      <HeaderBar reserve={null} menu={menu} />
      {reference && receipt ? (
        <main className="reservation-done">
          <RequestReceipt reference={reference} details={receipt} responseTime={responseTime} />
        </main>
      ) : (
        <main className="reservation-layout">
          <section className="reservation-form" aria-labelledby="book-title">
            <h1 id="book-title">
              {type === "banquet"
                ? "Plan your celebration"
                : type === "dining"
                  ? "Plan a meal with us"
                  : "Plan your stay"}
            </h1>
            <p className="reservation-intro">
              Tell us what you have in mind. The hotel replies with availability and the price. {REQUEST_COPY.noPayment}
            </p>
            <div className="reservation-kinds" role="group" aria-label="What would you like to plan?">
              {KINDS.map(k => (
                <button key={k.value} type="button" aria-pressed={type === k.value} onClick={() => switchType(k.value)}>
                  <strong>{k.label}</strong>
                  <span>{k.hint}</span>
                </button>
              ))}
            </div>
            <form id="booking-form" onSubmit={submit}>
              {/* Spam trap: hidden from guests and screen readers; only bots fill it in. */}
              <div className="form-trap" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
              </div>
              <fieldset>
                <legend>
                  <span aria-hidden="true">1</span> {type === "room" ? "Your stay" : "Your plans"}
                </legend>
                <div className="date-range">
                  <div className="field">
                    <label htmlFor="arrival">{type === "room" ? "Check-in" : "Event date"}</label>
                    <input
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
                          type === "room" && next && (!checkout || checkout <= next) ? addDaysISO(next, 1) : checkout;
                        changeDates(next, out);
                      }}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="departure">{type === "room" ? "Check-out" : "End date (optional)"}</label>
                    <input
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
                </div>
                {datesLine && !dateProblem && (
                  <p className="dates-line" aria-live="polite">
                    {datesLine}
                  </p>
                )}
                {dateProblem && (
                  <p id="date-error" className="field-error date-error" role="alert">
                    {dateProblem}
                  </p>
                )}

                {type === "room" && (
                  <div className="choice-group" role="radiogroup" aria-labelledby="room-choice-label">
                    <p id="room-choice-label" className="choice-label">
                      Room preference
                    </p>
                    <div className="room-choices">
                      <label className="room-choice room-choice-any">
                        <input
                          type="radio"
                          name="roomChoice"
                          value={ANY_ROOM}
                          checked={choice === ANY_ROOM}
                          onChange={() => choose(ANY_ROOM)}
                          required
                        />
                        <span>
                          <strong>Any room type</strong>
                          <small>The hotel suggests one for your party</small>
                        </span>
                      </label>
                      {rooms.map(r => (
                        <label key={r.slug} className="room-choice">
                          <input
                            type="radio"
                            name="roomChoice"
                            value={r.slug}
                            checked={choice === r.slug}
                            onChange={() => choose(r.slug)}
                            required
                          />
                          {/* Eager: before a room is chosen, a thumbnail can be the largest image on the page. */}
                          <Image src={r.image} alt="" width={96} height={96} sizes="72px" loading="eager" />
                          <span>
                            <strong>{r.name}</strong>
                            <small className="num">{rateParts(r).join(", ") || "Rate on request"}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                    {/* The thumbnails are too small to carry a label each; the slip names the chosen one. */}
                    {rooms.some(r => r.sample) && <p className="field-help">Room pictures are representative.</p>}
                  </div>
                )}
                {type === "banquet" && (
                  <div className="choice-group" role="radiogroup" aria-labelledby="package-choice-label">
                    <p id="package-choice-label" className="choice-label">
                      Hall or package preference
                    </p>
                    <div className="package-choices">
                      {[{ value: "Banquet hall", name: "Not sure yet", detail: "Talk through options with the hotel" }]
                        .concat(
                          halls.map(h => ({
                            value: HALL_PREFIX + h.name,
                            name: h.name,
                            detail: [h.capacity, h.location].filter(Boolean).join(", "),
                          })),
                          packages.map(p => ({
                            value: "Banquet - " + p.name,
                            name: p.name,
                            detail: [p.capacity, p.price].filter(Boolean).join(", "),
                          })),
                        )
                        .map(p => (
                          <label key={p.value} className="package-choice">
                            <input
                              type="radio"
                              name="packageChoice"
                              value={p.value}
                              checked={choice === p.value}
                              onChange={() => choose(p.value)}
                            />
                            <span>
                              <strong>{p.name}</strong>
                              {p.detail && <small>{p.detail}</small>}
                            </span>
                          </label>
                        ))}
                    </div>
                  </div>
                )}

                <div className="reservation-fields">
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
                    label="Guests in your party"
                    value={guests}
                    min={1}
                    max={type === "banquet" ? 300 : 20}
                    onChange={setGuests}
                  />
                </div>
              </fieldset>

              <fieldset>
                <legend>
                  <span aria-hidden="true">2</span> How can we reach you?
                </legend>
                <div className="field">
                  <label htmlFor="name">Full name</label>
                  <input
                    id="name"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                    aria-invalid={Boolean(nameProblem) || undefined}
                    aria-describedby={nameProblem ? "name-error" : undefined}
                    placeholder="As it should appear on the reservation"
                    onChange={e => nameProblem && setNameProblem(e.target.value.trim() ? "" : "Enter your full name.")}
                  />
                  {nameProblem && (
                    <small id="name-error" className="field-error" role="alert">
                      {nameProblem}
                    </small>
                  )}
                </div>
                <div className="reservation-fields">
                  <div className="field">
                    <label htmlFor="mobile">Phone number</label>
                    <input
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
                      <small id="mobile-error" className="field-error" role="alert">
                        {phoneProblem}
                      </small>
                    )}
                    <small id="mobile-help">
                      We&apos;ll reply on WhatsApp or by phone. Indian numbers don&apos;t need +91.
                    </small>
                  </div>
                  <div className="field">
                    <label htmlFor="email">
                      Email <span className="optional">optional</span>
                    </label>
                    <input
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
                      <small id="email-error" className="field-error" role="alert">
                        {emailProblem}
                      </small>
                    )}
                    <small id="email-help">Add an email to check your request&apos;s status online.</small>
                  </div>
                </div>
              </fieldset>

              <fieldset>
                <legend>
                  <span aria-hidden="true">3</span> Anything we should know?
                </legend>
                <div className="field">
                  <label htmlFor="special-requests">
                    Special requests <span className="optional">optional</span>
                  </label>
                  <textarea
                    id="special-requests"
                    name="specialRequests"
                    rows={4}
                    maxLength={SPECIAL_REQUESTS_MAX}
                    aria-describedby="special-requests-help special-requests-count"
                    value={specialRequests}
                    onChange={e => setSpecialRequests(e.target.value)}
                    placeholder={
                      type === "room"
                        ? "Early arrival, a quiet room, an extra bed or accessibility needs"
                        : type === "banquet"
                          ? "The occasion, seating, décor or dietary needs"
                          : "The time you’d like, the occasion, seating or dietary needs"
                    }
                  />
                  <div className="field-meta">
                    <small id="special-requests-help">Please do not include card or ID details.</small>
                    <small id="special-requests-count" className={specialLeft <= 50 ? "is-near-limit" : undefined}>
                      {specialRequests.length} / {SPECIAL_REQUESTS_MAX}
                    </small>
                  </div>
                  {/* Announced only near the limit, so screen readers are not interrupted on every keystroke. */}
                  <p className="sr-only" aria-live="polite">
                    {specialLeft <= 50 ? `${specialLeft} characters left.` : ""}
                  </p>
                </div>
                {/* Most guests have no code, so the field stays folded away unless a link brought one. */}
                <details className="offer-code-field" open={codeOpen} onToggle={e => setCodeOpen(e.currentTarget.open)}>
                  <summary>Have an offer code?</summary>
                  <div className="field">
                    <label htmlFor="coupon-code">
                      Offer code <span className="optional">optional</span>
                    </label>
                    <input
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
                      style={{ textTransform: "uppercase" }}
                    />
                    {couponProblem && (
                      <small id="coupon-code-error" className="field-error" role="alert">
                        {couponProblem}
                      </small>
                    )}
                    <small id="coupon-code-help">
                      The hotel checks the offer&apos;s dates and conditions and applies it when it confirms your rate.
                    </small>
                  </div>
                </details>
              </fieldset>
            </form>
          </section>

          <aside className="booking-slip" aria-label="Your request">
            {photo && (
              <figure className="slip-photo photo" key={photo.src}>
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  width={420}
                  height={280}
                  sizes="(max-width:900px) 100vw, 420px"
                  loading="eager"
                />
                {photo.label && <span className="chip">{photo.label}</span>}
              </figure>
            )}
            <div className="slip-body">
              <h2>Your request</h2>
              <dl className="slip-lines" aria-live="polite">
                <div>
                  <dt>{CHOICE_LABEL[type]}</dt>
                  <dd>{choiceLabel || "Choose a room"}</dd>
                </div>
                <div>
                  <dt>{WHEN_LABEL[type]}</dt>
                  <dd className={checkin ? undefined : "is-empty"}>
                    {dateText}
                    {type === "room" && nights > 0 && (
                      <small>
                        {nights} night{nights === 1 ? "" : "s"}
                      </small>
                    )}
                  </dd>
                </div>
                {type === "room" && (
                  <div>
                    <dt>Rooms</dt>
                    <dd>{roomsRequested}</dd>
                  </div>
                )}
                <div>
                  <dt>Guests</dt>
                  <dd>{guests}</dd>
                </div>
              </dl>
              {type === "room" && estimate && (
                <div className="slip-estimate">
                  <span>
                    {rateLines(estimate.lines) +
                      (nights > 0 ? " × " + nights + " night" + (nights === 1 ? "" : "s") : ", per night")}
                  </span>
                  <strong className="num">{inr(total)}</strong>
                  <small>{REQUEST_COPY.estimateNote}</small>
                  {guests > 2 * roomsRequested && (
                    <small>
                      This estimate assumes up to two guests per room. The hotel will confirm the rooms your party
                      needs.
                    </small>
                  )}
                </div>
              )}
              <ul className="slip-promises">
                {REQUEST_COPY.promises.map(promise => (
                  <li key={promise}>{promise}</li>
                ))}
              </ul>
              {error && (
                <div className="alert" role="alert">
                  <p>{error}</p>
                  {sendFailed && (
                    <>
                      <p>You can also reach the hotel directly:</p>
                      <ContactActions message="Hello, I tried to send a reservation request on your website." />
                    </>
                  )}
                </div>
              )}
              {options === "failed" && (
                <div id="submit-status" className="alert" role="alert">
                  <p>
                    The latest room, hall and package options could not be loaded, so the request cannot be sent yet.
                  </p>
                  <p>
                    <button
                      type="button"
                      onClick={() => {
                        setOptions("loading");
                        loadOptions();
                      }}
                    >
                      Try again
                    </button>{" "}
                    or reach the hotel directly:
                  </p>
                  <ContactActions message={CONTACT_MESSAGE} />
                </div>
              )}
              <button
                className="btn btn-solid request-submit"
                form="booking-form"
                disabled={busy || options !== "ready"}
                aria-describedby={options === "ready" ? undefined : "submit-status"}
                type="submit"
              >
                {busy
                  ? "Sending your request…"
                  : options === "loading"
                    ? "Loading options…"
                    : "Send reservation request"}
              </button>
              {options === "loading" && (
                <p id="submit-status" className="note">
                  Getting the latest room, hall and package options. This only takes a moment.
                </p>
              )}
              <p className="note">
                We use your details only to reply to this request. See <Link href="/privacy">privacy</Link> and the{" "}
                <Link href="/guest-information">guest policies</Link>.
              </p>
            </div>
            <div className="slip-talk">
              <h3>Prefer to talk?</h3>
              <p>Call or message the hotel with your dates.</p>
              <ContactActions message={CONTACT_MESSAGE} />
            </div>
          </aside>
          {/* Phones: what the guest has chosen and the send button stay in reach while they scroll the form. */}
          <div className="book-summary-bar night">
            {/* One line each; the hidden comma keeps it a sentence for screen readers. */}
            <p>
              {summary.map((part, i) => (
                <span key={part} className={i ? undefined : "num"}>
                  {i > 0 && <span className="sr-only">, </span>}
                  {part}
                </span>
              ))}
            </p>
            <button className="btn btn-solid" form="booking-form" disabled={busy || options !== "ready"} type="submit">
              {busy ? "Sending…" : "Send request"}
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
