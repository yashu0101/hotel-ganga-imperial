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
