// Links to the hotel's configured phone and WhatsApp numbers. An empty string means
// "not configured": callers hide the action rather than render a broken link.
function digits(value: string) {
  return value.replace(/\D/g, "");
}

export function telHref(phone: string) {
  if (digits(phone).length < 6) return "";
  return "tel:" + (phone.trim().startsWith("+") ? "+" : "") + digits(phone);
}

export function whatsappHref(number: string, text = "") {
  let n = digits(number);
  if (n.length < 6) return "";
  // A 10-digit number without "+" is a local Indian number: wa.me needs the country code.
  if (n.length === 10 && !number.trim().startsWith("+")) n = "91" + n;
  return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "");
}

/** Whether two numbers are the same line however they are written (compares the last 10 digits). */
export function sameNumber(a: string, b: string) {
  const x = digits(a).slice(-10),
    y = digits(b).slice(-10);
  return x.length >= 6 && x === y;
}

type PhonePurposes = readonly { number: string; purpose: string }[];

/** What a number is for ("Front desk"), matched however it is written; "" when `purposes` doesn't list it. */
export function phonePurpose(phone: string, purposes: PhonePurposes) {
  return purposes.find(p => sameNumber(p.number, phone))?.purpose ?? "";
}

/**
 * The note beside a phone number: what it is for, when known, and how to use it ("Front desk · calls and WhatsApp",
 * "Reservations · calls", or just "Calls"). `whatsapp` is the configured WhatsApp number ("" when there is none).
 */
export function phoneNote(phone: string, whatsapp: string, purposes: PhonePurposes) {
  const channels = sameNumber(phone, whatsapp) ? "calls and WhatsApp" : "calls";
  const purpose = phonePurpose(phone, purposes);
  return purpose ? `${purpose} · ${channels}` : channels[0].toUpperCase() + channels.slice(1);
}
