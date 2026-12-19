"use client";
import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import ContactActions from "@/components/layout/ContactActions";
import SummaryList from "@/components/booking/SummaryList";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { displayDate } from "@/lib/reservation";
import { guestReference, receiptSummary, replyPromise, REQUEST_COPY } from "@/lib/request-copy";
import Icon from "@/components/ui/icon";

export type RequestKind = "room" | "banquet" | "dining";
/** Row labels shared by the booking form's summary slip and the receipt, so both read the same. */
export const CHOICE_LABEL: Record<RequestKind, string> = {
  room: "Room",
  banquet: "Hall or package",
  dining: "Dining",
};
/**
 * A stored choice in the words the guest picked it in: "Banquet hall" (no hall chosen) is "Not sure yet" on the form,
 * and a dining request is a table or a group meal. Display only: the stored values stay as the admin knows them.
 */
export function choiceText(value: string) {
  if (value === "Banquet hall") return "Not sure yet";
  if (value === "Dining enquiry") return "Table or group meal";
  return value;
}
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
  /** The choice as the guest saw it in the form, e.g. "Deluxe Room", "Trisul" or "Gold". */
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
  // Once the reference is on the clipboard, the copy button's icon becomes a check (drawn in, .m-tick).
  const [copyDone, setCopyDone] = useState(false);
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
  // The receipt replaces the form in reading order (motion.css .m-enter: each block rises in turn as it mounts), and
  // the reference arrives last, rising out of its own line (.m-ref).
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="grid gap-3" role="status">
        {/* Focused on arrival so screen readers start here; the focus is programmatic, so no ring. */}
        <h1 tabIndex={-1} ref={heading} className="m-enter mb-3 text-4xl focus:outline-none">
          {REQUEST_COPY.receivedHeading}
        </h1>
        <p className="receipt-ref m-enter m-0 text-base [--enter-i:1]">
          Your reference <strong className="num m-ref mt-1 block text-2xl tracking-[0.08em] text-brand">{ref}</strong>
        </p>
        <p className="m-enter m-0 max-w-measure text-base [--enter-i:2]">
          {REQUEST_COPY.receivedNote} We&apos;ll contact you about availability and the price.
          {reply && " " + reply + "."}
        </p>
      </div>
      <SummaryList className="m-enter [--enter-i:3]" rows={rows.map(([label, value]) => ({ label, value }))} />
      <div className="m-enter grid gap-3 [--enter-i:4] sm:flex sm:flex-wrap print:hidden">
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
              setCopyDone(true);
            } catch {
              setCopied("We couldn't copy it automatically. Your reference is " + ref + ".");
            }
          }}
        >
          {copyDone ? <Check aria-hidden="true" className="m-tick" strokeWidth={2.5} /> : <Icon name="copy" />}
          Copy reference
        </Button>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          <Icon name="print" />
          Print summary
        </Button>
      </div>
      {/* Takes no room (and no gap) until there is something to say. The live region stays; its message fades in. */}
      <p className="m-0 text-sm text-muted-foreground empty:hidden" aria-live="polite">
        {copied && (
          <span
            key={copied}
            className="block fade-in slide-in-from-top-1 animation-duration-300 ease-out motion-safe:animate-in"
          >
            {copied}
          </span>
        )}
      </p>
      <Card className="m-enter gap-4 border-0 bg-band p-6 [--enter-i:5] print:hidden">
        <h2 className="text-xl">While you wait</h2>
        {details.hasEmail ? (
          <>
            <p className="m-0">You can check its status at any time with your reference and email.</p>
            {/* On its own line: a 44px link inside the sentence stretched the line it sat on. */}
            <Button asChild variant="link" className="self-start">
              <Link href={"/track?ref=" + ref}>Track your request</Link>
            </Button>
          </>
        ) : (
          <p className="m-0">If you contact us before we reply, please quote reference {ref}.</p>
        )}
        <ContactActions
          message={"Hello, I sent a request on your website. My reference is " + ref + "."}
          // Full width and stacked on phones, like the buttons above; side by side at their own width from 601px.
          className="grid gap-2 sm:grid-cols-[repeat(2,max-content)] sm:gap-3"
        />
        <p className="m-0 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="/guest-information">Policies and FAQs</Link>
          <Link href="/">Back to the home page</Link>
        </p>
      </Card>
    </div>
  );
}
