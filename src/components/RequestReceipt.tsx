"use client";
import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import ContactActions from "@/components/ContactActions";
import SummaryList from "@/components/SummaryList";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { displayDate } from "@/lib/reservation";
import { guestReference, receiptSummary, replyPromise, REQUEST_COPY } from "@/lib/request-copy";
import Icon from "@/components/Icon";

export type RequestKind = "room" | "banquet" | "dining";
/** Row labels shared by the booking form's summary slip and the receipt, so both read the same. */
export const CHOICE_LABEL: Record<RequestKind, string> = {
  room: "Room",
  banquet: "Hall or package",
  dining: "Enquiry",
};
export const WHEN_LABEL: Record<RequestKind, string> = { room: "Stay", banquet: "Date", dining: "Date" };

export function nightsBetween(checkin: string, checkout: string) {
  return checkin && checkout ? Math.round((Date.parse(checkout) - Date.parse(checkin)) / 86400000) : 0;
}
/** "Sat, 5 Dec to Mon, 7 Dec" (with the year when asked). Empty when no arrival date is chosen. */
export function whenText(kind: RequestKind, checkin: string, checkout: string, withYear = false) {
  if (!checkin) return "";
  const start = displayDate(checkin, withYear);
  const hasEnd = kind === "room" ? Boolean(checkout) : Boolean(checkout) && checkout > checkin;
  return hasEnd ? start + " to " + displayDate(checkout, withYear) : start;
}

export interface ReceiptDetails {
  kind: RequestKind;
  name: string;
  /** The choice as the guest saw it in the form, e.g. "Deluxe Room", "Fourth-floor banquet hall" or "Gold". */
  preference: string;
  checkin: string;
  checkout: string;
  guests: number;
  rooms: number;
  specialRequests?: string;
  coupon?: string;
  /** Request tracking needs the email the guest gave, so the link is only offered when there is one. */
  hasEmail?: boolean;
}
export default function RequestReceipt({
  reference,
  details,
  responseTime = "",
}: {
  reference: string;
  details: ReceiptDetails;
  /** The hotel's published reply window (Admin → Settings); nothing is promised until it is set. */
  responseTime?: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => heading.current?.focus(), []);
  const ref = guestReference(reference);
  const reply = replyPromise(responseTime);
  const nights = details.kind === "room" ? nightsBetween(details.checkin, details.checkout) : 0;
  const rows: [string, string][] = [
    ["Name", details.name],
    [CHOICE_LABEL[details.kind], details.preference],
    [
      WHEN_LABEL[details.kind],
      whenText(details.kind, details.checkin, details.checkout, true) +
        (nights > 0 ? ` (${nights} night${nights === 1 ? "" : "s"})` : ""),
    ],
    ...(details.kind === "room" ? [["Rooms", String(details.rooms)] as [string, string]] : []),
    ["Guests", String(details.guests)],
    ...(details.specialRequests ? [["Special requests", details.specialRequests] as [string, string]] : []),
    ...(details.coupon ? [["Offer code", details.coupon] as [string, string]] : []),
  ];
  function download() {
    const url = URL.createObjectURL(
      new Blob([receiptSummary(reference, rows, responseTime)], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "ganga-imperial-request-" + ref + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="grid gap-3" role="status">
        {/* Focused on arrival so screen readers start here; the focus is programmatic, so no ring. */}
        <h1 tabIndex={-1} ref={heading} className="mb-3 text-4xl focus:outline-none">
          {REQUEST_COPY.receivedHeading}
        </h1>
        <p className="receipt-ref m-0 text-base">
          Your reference <strong className="num mt-1 block text-2xl tracking-[0.08em] text-brand">{ref}</strong>
        </p>
        <p className="m-0 max-w-measure text-base">
          {REQUEST_COPY.receivedNote} The hotel will contact you about availability and the rate.
          {reply && " " + reply + "."}
        </p>
      </div>
      <SummaryList rows={rows.map(([label, value]) => ({ label, value }))} />
      <div className="grid gap-3 sm:flex sm:flex-wrap print:hidden">
        <Button type="button" variant="outline" onClick={download}>
          <Icon name="download" />
          Save request summary
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(ref);
              setCopied("Reference " + ref + " copied.");
            } catch {
              setCopied("Copy this reference: " + ref);
            }
          }}
        >
          <Icon name="copy" />
          Copy reference
        </Button>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          <Icon name="print" />
          Print summary
        </Button>
      </div>
      {/* Takes no room (and no gap) until there is something to say. */}
      <p className="m-0 text-sm text-muted-foreground empty:hidden" aria-live="polite">
        {copied}
      </p>
      <Card className="gap-4 border-0 bg-band p-6 print:hidden">
        <h2 className="text-xl">While you wait</h2>
        {details.hasEmail ? (
          <>
            <p className="m-0">Check its status any time with your reference and email.</p>
            {/* On its own line: a 44px link inside the sentence stretched the line it sat on. */}
            <Button asChild variant="link" className="self-start">
              <Link href={"/track?ref=" + ref}>Track your request</Link>
            </Button>
          </>
        ) : (
          <p className="m-0">To talk to the hotel before it replies, quote reference {ref}.</p>
        )}
        <ContactActions
          message={"Hello, I sent reservation request " + ref + " on your website."}
          // Full width and stacked on phones, like the buttons above; side by side at their own width from 601px.
          className="grid gap-2 sm:grid-cols-[repeat(2,max-content)] sm:gap-3"
        />
        <p className="m-0 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="/guest-information">Hotel policies and FAQs</Link>
          <Link href="/">Back to the home page</Link>
        </p>
      </Card>
    </div>
  );
}
