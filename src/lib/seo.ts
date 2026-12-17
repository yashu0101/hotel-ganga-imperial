// schema.org Hotel structured data for the homepage. Only facts the site actually knows are
// included: unset contact details and unapproved times are omitted, never guessed.
import { HOTEL_TAGLINE, POSTAL_ADDRESS, RESTAURANT_FULL_NAME, SITE_CONFIG } from "@/lib/config";
import { nightlyRate } from "@/lib/reservation";

// The Services section's list (Facilities.tsx), named as guests see it. The pool, spa, gym and table tennis the first
// site listed stay out until the hotel confirms them (17 December 2026).
const AMENITIES = ["Banquet halls", "Event catering", "Wi-Fi", "Power backup", "24/7 security"];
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

/** "6:00 am – 10:30 pm" as schema.org opening hours ("Mo-Su 06:00-22:30"); "" when either end isn't a time. */
export function openingHours(text: string) {
  const [from, to, ...rest] = text.split(/\s*(?:–|—|-|\bto\b)\s*/i);
  const open = isoTime(from ?? ""),
    close = isoTime(to ?? "");
  return open && close && !rest.length ? `Mo-Su ${open}-${close}` : "";
}

/**
 * The address as search engines want it. The hotel's own address (the built-in one) is given in parts; one set
 * another way (NEXT_PUBLIC_HOTEL_ADDRESS) is kept as written, since its parts are unknown.
 */
function postalAddress(address: string) {
  if (address !== SITE_CONFIG.contact.address || !address.includes(POSTAL_ADDRESS.postalCode)) return address;
  return { "@type": "PostalAddress", ...POSTAL_ADDRESS };
}

export function hotelJsonLd({
  rooms,
  contact,
  siteUrl,
  times = { checkIn: "", checkOut: "" },
}: {
  rooms: { name: string; slug?: string; rate: string; doubleRate?: string; hidden?: boolean; sampleRate?: boolean }[];
  contact: { phone: string; email: string; address: string; mapEmbedUrl: string };
  siteUrl: string;
  /** Approved check-in/check-out times and restaurant hours (Admin → Settings); "" leaves them out. */
  times?: { checkIn: string; checkOut: string; restaurant?: string };
}) {
  // Sample rates the hotel has not approved never reach search engines. Single and double rates both count.
  const rates = rooms
    .filter(r => !r.hidden && !r.sampleRate)
    .flatMap(r => [nightlyRate(r.rate), nightlyRate(r.doubleRate ?? "")])
    .filter((n): n is number => n !== null);
  const site = siteUrl.replace(/\/$/, "");
  const checkIn = isoTime(times.checkIn),
    checkOut = isoTime(times.checkOut);
  const restaurantHours = openingHours(times.restaurant ?? "");
  // Each visible room with its own page; only when the site's address is known, so the links are absolute.
  const roomPages = site
    ? rooms
        .filter(r => !r.hidden && r.slug)
        .map(r => ({ "@type": "HotelRoom", name: r.name, url: `${site}/rooms/${r.slug}` }))
    : [];
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    name: "Hotel Ganga Imperial",
    slogan: HOTEL_TAGLINE,
    description: `Rooms and a suite, the ${RESTAURANT_FULL_NAME} and banquet halls for weddings and events in Sarnath, Varanasi.`,
    ...(site ? { url: site, image: site + "/images/image-43.jpeg" } : {}),
    ...(contact.phone ? { telephone: contact.phone } : {}),
    ...(contact.email ? { email: contact.email } : {}),
    ...(contact.address ? { address: postalAddress(contact.address) } : {}),
    ...(contact.mapEmbedUrl ? { hasMap: contact.mapEmbedUrl } : {}),
    ...(checkIn ? { checkinTime: checkIn } : {}),
    ...(checkOut ? { checkoutTime: checkOut } : {}),
    ...(rates.length ? { priceRange: `${rupees(Math.min(...rates))}–${rupees(Math.max(...rates))} per night` } : {}),
    amenityFeature: AMENITIES.map(name => ({ "@type": "LocationFeatureSpecification", name, value: true })),
    ...(roomPages.length ? { containsPlace: roomPages } : {}),
    department: [
      {
        "@type": "Restaurant",
        name: RESTAURANT_FULL_NAME,
        ...(restaurantHours ? { openingHours: restaurantHours } : {}),
      },
    ],
  };
}

/**
 * schema.org BreadcrumbList for a page below the home page: Home, then `items` (the page itself last). null when
 * the site's address is unset, since breadcrumb links must be absolute.
 */
export function breadcrumbJsonLd(items: { name: string; path: string }[], siteUrl: string) {
  const site = siteUrl.replace(/\/$/, "");
  if (!site) return null;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.path === "/" ? site + "/" : site + item.path,
    })),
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
