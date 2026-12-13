"use client";

import { useEffect, useRef, useState, FormEvent } from "react";
import { displayDate } from "@/lib/reservation";

interface Result {
  reference: string;
  roomType: string;
  kind: "room" | "event" | "dining";
  roomsRequested: number;
  checkin: string;
  checkout: string;
  guests: number;
  status: string;
}
type Kind = Result["kind"];

/** Each status in words; "completed" reads differently for a stay, an event and a meal. */
function statusText(status: string, kind: Kind) {
  switch (status) {
    case "pending":
      return "Received, not yet confirmed. The hotel will contact you about availability and the rate.";
    case "confirmed":
      return "Confirmed by the hotel.";
    case "checked-in":
      return kind === "room" ? "Checked in." : "Under way.";
    case "checked-out":
      return kind === "room"
        ? "Completed. Thank you for staying with us."
        : kind === "event"
          ? "Completed. Thank you for celebrating with us."
          : "Completed. Thank you for dining with us.";
    case "cancelled":
      return "Cancelled.";
    default:
      return status;
  }
}

const CHOICE: Record<Kind, string> = { room: "Room", event: "Hall or package", dining: "Enquiry" };

export default function TrackRequest() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const referenceInput = useRef<HTMLInputElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);

  // The receipt links here as /track?ref=XXXXXXXX. Fill the reference in so the guest only types their email.
  // (Read on the client so the page itself stays static.)
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref")?.trim().slice(0, 64);
    if (ref && referenceInput.current && !referenceInput.current.value) {
      referenceInput.current.value = ref;
      emailInput.current?.focus();
    }
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setResult(null);
    const values = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: values.get("reference"), email: values.get("email") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error || "Please try again.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const dates = (r: Result) =>
    displayDate(r.checkin) + (r.checkout && r.checkout > r.checkin ? " to " + displayDate(r.checkout) : "");

  return (
    <div className="track">
      <form className="track-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="reference">Request reference</label>
          <input
            ref={referenceInput}
            id="reference"
            name="reference"
            required
            minLength={8}
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            placeholder="For example 3F9A12BC"
          />
        </div>
        <div className="field">
          <label htmlFor="track-email">Email you gave with the request</label>
          <input
            ref={emailInput}
            id="track-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={150}
            required
            placeholder="you@example.com"
          />
        </div>
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <div className="actions">
          {/* data-reserve-cta: the phone bar's request button steps aside while this one is on screen. */}
          <button className="btn btn-solid" type="submit" disabled={busy} data-reserve-cta>
            {busy ? "Checking…" : "Check status"}
          </button>
        </div>
      </form>
      {result && (
        <div className="track-result" role="status">
          <h2>
            Request <span className="num">{result.reference}</span>
          </h2>
          <p className="track-status">{statusText(result.status, result.kind)}</p>
          <dl className="policy-list">
            {[
              [
                CHOICE[result.kind] ?? "Preference",
                result.roomType +
                  (result.kind === "room" && result.roomsRequested > 1 ? " × " + result.roomsRequested : ""),
              ],
              [result.kind === "room" ? "Stay" : "Date", dates(result)],
              ["Guests", String(result.guests)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
