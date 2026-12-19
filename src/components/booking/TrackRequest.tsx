"use client";

import { useEffect, useRef, useState, FormEvent } from "react";
import { choiceText } from "@/components/booking/RequestReceipt";
import SummaryList from "@/components/booking/SummaryList";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
      return "Received, not yet confirmed. We'll contact you about availability and the price.";
    case "confirmed":
      return "Confirmed. We look forward to welcoming you.";
    case "checked-in":
      return kind === "room" ? "Checked in." : "In progress.";
    case "checked-out":
      return kind === "room"
        ? "Completed. Thank you for staying with us."
        : kind === "event"
          ? "Completed. Thank you for choosing us for your event."
          : "Completed. Thank you for dining with us.";
    case "cancelled":
      return "Cancelled. If you have any questions, please call or WhatsApp us.";
    default:
      return status;
  }
}

const CHOICE: Record<Kind, string> = { room: "Room", event: "Hall or package", dining: "Dining" };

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
      // A dropped connection rejects with the browser's own words ("Failed to fetch"): say it plainly instead.
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: values.get("reference"), email: values.get("email") }),
      }).catch(() => {
        throw Error("We couldn't connect. Please check your internet connection and try again.");
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error || "Something went wrong. Please try again.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const dates = (r: Result) =>
    displayDate(r.checkin) + (r.checkout && r.checkout > r.checkin ? " to " + displayDate(r.checkout) : "");

  // Motion (motion.css): the form fades in under the page intro as the page opens (a fade only: the email field may
  // already have focus); the result rises in after each lookup and its status follows a beat later.
  return (
    <div className="grid max-w-2xl gap-6">
      <form className="m-enter-fade grid gap-6 [--enter-i:3]" onSubmit={submit}>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="reference">Request reference</Label>
          <Input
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
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="track-email">Email you gave with the request</Label>
          <Input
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
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {/* data-reserve-cta: the phone bar's request button steps aside while this one is on screen. */}
        <Button className="justify-self-start" type="submit" disabled={busy} data-reserve-cta>
          {busy ? "Checking…" : "Check status"}
        </Button>
      </form>
      {result && (
        <Card className="track-result m-enter gap-3 border-l-4 border-l-brand p-6" role="status">
          <h2 className="text-xl">
            Request <span className="num">{result.reference}</span>
          </h2>
          <p className="m-enter-fade m-0 text-base font-semibold [--enter-delay:250ms]">
            {statusText(result.status, result.kind)}
          </p>
          <SummaryList
            rows={[
              {
                label: CHOICE[result.kind] ?? "Preference",
                value:
                  choiceText(result.roomType) +
                  (result.kind === "room" && result.roomsRequested > 1 ? " × " + result.roomsRequested : ""),
              },
              { label: result.kind === "room" ? "Stay" : "Date", value: dates(result) },
              { label: "Guests", value: String(result.guests) },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
