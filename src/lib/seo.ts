// schema.org Hotel structured data for the homepage. Only facts the site actually knows are
// included: unset contact details and unapproved times are omitted, never guessed.
import { HOTEL_TAGLINE } from "@/lib/config";
import { nightlyRate } from "@/lib/reservation";

const AMENITIES = [
  "Rooftop swimming pool",
  "Banquet hall",
  "Spa",
  "Gym",
  "Club lounge",
  "Table tennis",
  "24/7 security",
  "Power backup",
  "High-speed Wi-Fi",
];
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
const twoDigits = (n: number) => String(n).padStart(2, "0");

/**
 * A time as staff write it ("1:00 pm", "12:00 noon", "14:00") in the 24-hour form schema.org expects ("13:00").
 * "" when the text does not start with a recognisable time, so the property is left out instead of being wrong.
 */
export function isoTime(text: string) {
  const match = text.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|noon)?/i);
  if (!match || (!match[2] && !match[3])) return "";
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0),
    suffix = (match[3] ?? "").toLowerCase().replaceAll(".", "");
  if (suffix && (hours < 1 || hours > 12)) return "";
  if (suffix === "pm" && hours < 12) hours += 12;
  if (suffix === "am" && hours === 12) hours = 0;
  return hours > 23 || minutes > 59 ? "" : `${twoDigits(hours)}:${twoDigits(minutes)}`;
}

export function hotelJsonLd({
  rooms,
  contact,
  siteUrl,
  times = { checkIn: "", checkOut: "" },
}: {
  rooms: { name: string; rate: string; doubleRate?: string; hidden?: boolean; sampleRate?: boolean }[];
  contact: { phone: string; email: string; address: string; mapEmbedUrl: string };
  siteUrl: string;
  /** Approved check-in/check-out times (Admin → Settings); "" leaves them out. */
  times?: { checkIn: string; checkOut: string };
}) {
  // Sample rates the hotel has not approved never reach search engines. Single and double rates both count.
  const rates = rooms
    .filter(r => !r.hidden && !r.sampleRate)
    .flatMap(r => [nightlyRate(r.rate), nightlyRate(r.doubleRate ?? "")])
    .filter((n): n is number => n !== null);
  const site = siteUrl.replace(/\/$/, "");
  const checkIn = isoTime(times.checkIn),
    checkOut = isoTime(times.checkOut);
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    name: "Hotel Ganga Imperial",
    slogan: HOTEL_TAGLINE,
    description: "Premium rooms, a rooftop swimming pool and a banquet hall under one warmly lit roof.",
    ...(site ? { url: site, image: site + "/images/image-43.jpeg" } : {}),
    ...(contact.phone ? { telephone: contact.phone } : {}),
    ...(contact.email ? { email: contact.email } : {}),
    ...(contact.address ? { address: contact.address } : {}),
    ...(contact.mapEmbedUrl ? { hasMap: contact.mapEmbedUrl } : {}),
    ...(checkIn ? { checkinTime: checkIn } : {}),
    ...(checkOut ? { checkoutTime: checkOut } : {}),
    ...(rates.length ? { priceRange: `${rupees(Math.min(...rates))}–${rupees(Math.max(...rates))} per night` } : {}),
    amenityFeature: AMENITIES.map(name => ({ "@type": "LocationFeatureSpecification", name, value: true })),
  };
}

/**
 * Canonical URL metadata for a page path. Omitted when NEXT_PUBLIC_SITE_URL (metadataBase) is unset,
 * so builds never emit localhost canonicals.
 */
export function canonical(path: string) {
  return process.env.NEXT_PUBLIC_SITE_URL ? { alternates: { canonical: path } } : {};
}

/** Serialise for a <script type="application/ld+json"> tag without allowing it to close the tag. */
export function jsonLdScript(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
