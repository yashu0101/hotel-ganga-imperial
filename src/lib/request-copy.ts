/**
 * Every guest-facing line about what a request is, what it isn't, and what happens next. Reservations are requests:
 * no payment, no live inventory, no automatic confirmation. Keeping the wording here means it reads the same on
 * every page, and the switch to instant booking (feat/razorpay-instant-booking) is one edit.
 */
export const REQUEST_COPY = {
  /** The one full statement, used near the main request buttons and on the receipt. */
  notHeld: "Nothing is charged and no room is held until we confirm.",
  /** Shortest form, for footers and small notes. */
  noPayment: "No payment is taken on this website.",
  /**
   * Under room rates. Prices only say "+ GST": the hotel asked (17 December 2026) for no GST rate or GST amount
   * anywhere on the site.
   */
  ratesNote: "Rates are indicative, per night, plus GST. We confirm your room and rate when we reply.",
  /** Beside a room's rate: "₹4,000 per night + GST". */
  perNight: "per night + GST",
  /** Beside the /book estimate's amount, which is before GST: "₹8,000 + GST". */
  plusGst: "+ GST",
  /** Under the /book estimate. */
  estimateNote: "An estimate for your stay. We confirm the final rate when we reply.",
  /** Promises beside the request form's submit button. */
  promises: [
    "No payment is taken on this website",
    "We check availability and reply to you",
    "You agree on the price and terms before anything is confirmed",
  ],
  /** The receipt's heading and status. */
  receivedHeading: "Request received, not yet confirmed",
  receivedStatus: "Waiting for our reply",
  receivedNote: "Nothing has been charged, and no room, hall or table is held yet.",
  /** "How a request works", home page. */
  steps: [
    {
      title: "Share your plans",
      text: "Choose your dates, a room and the number of guests. No payment is taken.",
    },
    {
      title: "Receive a personal quote",
      text: "We check availability and reply with the price, what's included and the terms.",
    },
    {
      title: "Confirm with us",
      text: "Agree on the details with us. Only then is your reservation confirmed.",
    },
  ],
} as const;

/** "We reply within 2 hours…" once the hotel has published a reply window (Admin → Settings); "" until then. */
export function replyPromise(responseTime: string) {
  const text = responseTime.trim();
  return text ? `Reply time: ${text}` : "";
}

/** The reference guests see, quote, copy and save: the first 8 characters of the request's id, in capitals. */
export function guestReference(id: string) {
  return id.slice(0, 8).toUpperCase();
}

/** The receipt as plain text, for "Save request summary": the reference, what was asked for, and what it isn't. */
export function receiptSummary(id: string, rows: [string, string][], responseTime: string) {
  const reply = replyPromise(responseTime);
  return [
    "Hotel Ganga Imperial: your request",
    "Reference: " + guestReference(id),
    "Status: " + REQUEST_COPY.receivedHeading,
    ...rows.map(([label, value]) => label + ": " + value),
    "",
    REQUEST_COPY.receivedNote + " We will contact you about availability, the price and the terms.",
    ...(reply ? [reply + "."] : []),
  ].join("\n");
}
