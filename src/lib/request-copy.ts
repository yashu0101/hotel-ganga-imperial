/**
 * Every guest-facing line about what a request is, what it isn't, and what happens next. Reservations are requests:
 * no payment, no live inventory, no automatic confirmation. Keeping the wording here means it reads the same on
 * every page, and the switch to instant booking (feat/razorpay-instant-booking) is one edit.
 */
export const REQUEST_COPY = {
  /** The one full statement, used near the main request buttons and on the receipt. */
  notHeld: "Nothing is charged and no room is held until the hotel confirms.",
  /** Shortest form, for footers and small notes. */
  noPayment: "No payment is taken on this website.",
  /** Under room rates. GST on rooms: `roomGstPercent()` in reservation.ts. */
  ratesNote:
    "Indicative rates per night, before GST (5% on rooms up to ₹7,500 a night, 18% above). The hotel confirms your rate and room when it replies.",
  /** Beside a room's rate, with its GST from `roomGstLabel()`: "per night + 5% GST". */
  perNight: (gst: string) => "per night + " + gst,
  /** Under the /book estimate. */
  estimateNote: "Indicative, including GST. The hotel confirms the final rate.",
  /** Promises beside the request form's submit button. */
  promises: [
    "No payment is taken on this website",
    "The hotel confirms availability with you",
    "You agree the price and terms before anything is confirmed",
  ],
  /** The receipt's heading and status. */
  receivedHeading: "Request received, not yet confirmed",
  receivedStatus: "Waiting for the hotel to reply",
  receivedNote: "Nothing has been charged and no room is held yet.",
  /** "How a request works", home page. */
  steps: [
    {
      title: "Share your plans",
      text: "Choose your dates, a room and how many are coming. No payment is taken.",
    },
    {
      title: "Receive a personal quote",
      text: "The hotel checks availability and replies with the price, what's included and the terms.",
    },
    {
      title: "Confirm with the hotel",
      text: "Agree the details directly with the hotel. Only then is your reservation confirmed.",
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
    "Hotel Ganga Imperial: reservation request",
    "Reference: " + guestReference(id),
    "Status: " + REQUEST_COPY.receivedHeading,
    ...rows.map(([label, value]) => label + ": " + value),
    "",
    REQUEST_COPY.receivedNote + " The hotel agrees the availability, price and terms with you.",
    ...(reply ? [reply + "."] : []),
  ].join("\n");
}
