import type { Hall, HotelSettings, RoomSpecification } from "./types";

/**
 * Hotel policies and privacy-notice facts as first shipped. Staff change them under Admin → Settings (stored in the
 * database); these values fill in anything not changed there. Leave a value "" until the hotel approves it: empty
 * values are hidden on the site (never shown as "to be updated") and listed in the admin launch checklist instead.
 */
export const DEFAULT_SETTINGS: HotelSettings = {
  // Check-out, the bar's hours and the extra-bed price are from the hotel's printed tariff card (November 2026). The
  // hotel confirmed (10 December 2026) check-in at noon and the restaurant open 6 am – 10:30 pm; the card's
  // 1:00 pm check-in and 7:30 am opening are out of date.
  checkIn: "12 noon",
  checkOut: "11 am",
  restaurantHours: "6 am – 10:30 pm",
  barHours: "2 pm – 11 pm",
  cancellation: "We share the cancellation terms for your dates with your quote.",
  deposits: "Any deposit and payment terms are set out in your quote. No payment is taken on this website.",
  children: "An extra bed is ₹1,200 + GST. Rates for children are confirmed in your quote.",
  identification: "We will let you know which identification to bring before you arrive.",
  accessibility: "Please contact us before you travel to confirm step-free access and accessible room features.",
  responseTime: "",
  // The registered business name and the privacy email, as the hotel gave them in its checklist answers
  // (10 December 2026).
  legalEntity: "Ganga Imperial Hospitality Pvt. Ltd.",
  privacyContactName: "the General Manager",
  privacyContactEmail: "reservation.hgi1@gmail.com",
  retentionMonths: 12,
  providers: ["Vercel (website hosting)", "Neon (database that stores reservation requests)"],
  privacyLastUpdated: "13 December 2026",
};

// Room facts and inclusions are stored with each room and edited in the admin (Room Types).
const ROOM_FACT_LABELS: [keyof RoomSpecification, string][] = [
  ["size", "Room size"],
  ["bed", "Bed configuration"],
  ["occupancy", "Maximum occupancy"],
  ["bathroom", "Bathroom"],
  ["location", "Location in the hotel"],
  ["view", "View"],
];

/**
 * The room a /rooms/<slug> or /book?room=… link means: by its current address, then by an address it had before
 * (the caller redirects), then by name (booking links made before rooms had their own address).
 */
export function findRoom<T extends { slug: string; name: string; previousSlugs?: string[] }>(
  rooms: T[],
  wanted: string,
): T | undefined {
  if (!wanted) return undefined;
  return (
    rooms.find(r => r.slug === wanted) ??
    rooms.find(r => r.previousSlugs?.includes(wanted)) ??
    rooms.find(r => r.name === wanted)
  );
}

/** Approved facts for a room as [label, value] pairs. Unknown facts are left out. */
export function roomFacts(spec: Partial<RoomSpecification> | undefined): [string, string][] {
  return ROOM_FACT_LABELS.filter(([key]) => spec?.[key]?.trim()).map(([key, label]) => [label, spec![key]!.trim()]);
}

/** A hall as a sentence or title names it: "Trisul banquet hall", or the name alone when it says "hall" already. */
export const hallTitle = (name: string) => (/\bhall\b/i.test(name) ? name : name + " banquet hall");

/** A hall's facts for guests, as [label, value]; facts the hotel hasn't given ("") are left out. */
export function hallFacts(hall: Pick<Hall, "location" | "capacity" | "area">): [string, string][] {
  return (
    [
      ["Location", hall.location],
      ["Capacity", hall.capacity],
      ["Area", hall.area],
    ] as [string, string][]
  )
    .map(([label, value]): [string, string] => [label, value.trim()])
    .filter(([, value]) => value);
}

type SampleItem = { active?: boolean; sample?: boolean };
export type LaunchGroup = "contact" | "policies" | "privacy" | "rooms" | "content";
/** One thing to finish before launch. The admin shows it in the staff's language; see launchItemText for English. */
export interface LaunchItem {
  group: LaunchGroup;
  key:
    | "phone"
    | "whatsapp"
    | "email"
    | "address"
    | "map"
    | "social"
    | "times"
    | "responseTime"
    | "legalEntity"
    | "privacyContact"
    | "retention"
    | "privacyReviewed"
    | "roomFacts"
    | "roomPhoto"
    | "roomRate"
    | "offer"
    | "package"
    | "hallPhoto"
    | "dining";
  /** The room, offer, package or dining option it is about. */
  name?: string;
  /** Room facts still unknown. */
  facts?: (keyof RoomSpecification)[];
  /** The environment variable that sets a contact detail. */
  env?: string;
}
export interface LaunchInput {
  contact: { phone: string; whatsapp: string; email: string; address: string; mapEmbedUrl: string };
  settings: HotelSettings;
  /** The rooms guests can see. */
  rooms: ({ name: string; sample?: boolean; sampleRate?: boolean } & Partial<RoomSpecification>)[];
  offers?: ({ title: string } & SampleItem)[];
  packages?: ({ name: string } & SampleItem)[];
  dining?: ({ name: string } & SampleItem)[];
  halls?: ({ name: string } & SampleItem)[];
  /** The hotel's social media pages (SOCIAL_LINKS in config.ts); "" = not set. Left out, they aren't checked. */
  social?: readonly { url: string }[];
}

/** Guest-facing details still missing before launch, and sample content guests can see. */
export function launchChecklist({
  contact,
  settings,
  rooms,
  offers = [],
  packages = [],
  dining = [],
  halls = [],
  social,
}: LaunchInput) {
  const items: LaunchItem[] = [];
  const envs: [keyof LaunchInput["contact"], LaunchItem["key"], string][] = [
    ["phone", "phone", "NEXT_PUBLIC_HOTEL_PHONE"],
    ["whatsapp", "whatsapp", "NEXT_PUBLIC_HOTEL_WHATSAPP"],
    ["email", "email", "NEXT_PUBLIC_HOTEL_EMAIL"],
    ["address", "address", "NEXT_PUBLIC_HOTEL_ADDRESS"],
    ["mapEmbedUrl", "map", "NEXT_PUBLIC_HOTEL_MAP_URL"],
  ];
  for (const [field, key, env] of envs) if (!contact[field]?.trim()) items.push({ group: "contact", key, env });
  // Optional: the hotel may have no pages at all, so one page is enough to clear it.
  if (social && !social.some(s => s.url))
    items.push({
      group: "contact",
      key: "social",
      env: "NEXT_PUBLIC_HOTEL_INSTAGRAM / _FACEBOOK / _YOUTUBE / _PINTEREST",
    });
  if (!settings.checkIn || !settings.checkOut) items.push({ group: "policies", key: "times" });
  if (!settings.responseTime) items.push({ group: "policies", key: "responseTime" });
  const privacy: [keyof HotelSettings, LaunchItem["key"]][] = [
    ["legalEntity", "legalEntity"],
    ["privacyContactName", "privacyContact"],
    ["retentionMonths", "retention"],
    ["privacyLastUpdated", "privacyReviewed"],
  ];
  for (const [field, key] of privacy) if (!String(settings[field] || "").trim()) items.push({ group: "privacy", key });
  for (const room of rooms) {
    const facts = ROOM_FACT_LABELS.filter(([key]) => !room[key]?.trim()).map(([key]) => key);
    if (facts.length) items.push({ group: "rooms", key: "roomFacts", name: room.name, facts });
    if (room.sample) items.push({ group: "rooms", key: "roomPhoto", name: room.name });
    if (room.sampleRate) items.push({ group: "rooms", key: "roomRate", name: room.name });
  }
  // Only what guests can see: a switched-off sample is harmless until someone switches it on.
  for (const o of offers) if (o.active && o.sample) items.push({ group: "content", key: "offer", name: o.title });
  for (const p of packages) if (p.active && p.sample) items.push({ group: "content", key: "package", name: p.name });
  for (const d of dining) if (d.active && d.sample) items.push({ group: "content", key: "dining", name: d.name });
  for (const h of halls) if (h.active && h.sample) items.push({ group: "content", key: "hallPhoto", name: h.name });
  return items;
}

const CONTACT_LABELS: Partial<Record<LaunchItem["key"], string>> = {
  phone: "Hotel phone number",
  whatsapp: "WhatsApp number",
  email: "Reservations email",
  address: "Hotel address",
  map: "Map / directions link",
  social: "Social media pages, optional (Instagram, Facebook, YouTube, Pinterest)",
};
/** A checklist item in English, for example “Deluxe Room: sample rate, confirm or change it (admin → Room types)”. */
export function launchItemText(item: LaunchItem): string {
  const settings = " (admin → Settings)";
  switch (item.key) {
    case "times":
      return "Check-in and check-out times" + settings;
    case "responseTime":
      return "Typical response time to requests" + settings;
    case "legalEntity":
      return "Privacy notice: legal business name" + settings;
    case "privacyContact":
      return "Privacy notice: grievance officer / privacy contact" + settings;
    case "retention":
      return "Privacy notice: how long requests are kept" + settings;
    case "privacyReviewed":
      return "Privacy notice: last-reviewed date" + settings;
    case "roomFacts": {
      const labels = ROOM_FACT_LABELS.filter(([key]) => item.facts?.includes(key)).map(([, l]) => l.toLowerCase());
      return `${item.name}: ${labels.join(", ")} (admin → Room types)`;
    }
    case "roomPhoto":
      return `${item.name}: real photography (currently a representative image)`;
    case "roomRate":
      return `${item.name}: sample rate, confirm or change it (admin → Room types)`;
    case "offer":
      return `Offer “${item.name}”: sample offer, approve or remove it (admin → Offers)`;
    case "package":
      return `${item.name}: sample price and details (admin → Banquet packages)`;
    case "hallPhoto":
      return `${item.name}: real photography (currently a representative image) (admin → Halls)`;
    case "dining":
      return `${item.name}: sample price and details (admin → Dining)`;
    default:
      return `${CONTACT_LABELS[item.key]} (${item.env})`;
  }
}
/** The launch checklist in English. */
export function missingLaunchDetails(input: LaunchInput): string[] {
  return launchChecklist(input).map(launchItemText);
}

export const GUEST_FAQS = [
  {
    question: "Is my reservation confirmed when I send a request?",
    answer:
      "No. Your request tells us what you need. We then confirm availability, the final price and the terms with you, and only then is your stay or event reserved.",
  },
  {
    question: "Will I be charged on this website?",
    answer: "No. Nothing is charged on this website. Any deposit or payment terms are set out in your quote.",
  },
  {
    question: "Are the rates on the website final?",
    answer: "No. They are indicative, plus GST. We confirm your rate, room, inclusions and any offer when we reply.",
  },
  {
    question: "Can I request several rooms?",
    answer:
      "Yes, up to 10 rooms in one request. Choose the number of rooms and the total number of guests on the request form, and we will suggest a suitable room arrangement.",
  },
  {
    question: "Can I enquire about a banquet or a meal at the restaurant?",
    answer:
      "Yes. On the request form, choose “A banquet” or “Dining”, add your date and number of guests, and send it. Dining requests are for up to 20 guests. We reply with availability and a quote.",
  },
  {
    question: "How can I ask about accessibility or special arrangements?",
    answer:
      "Add them to the “Special requests” box on the request form, or call or WhatsApp us. If an arrangement is essential to your stay, please confirm it with us before you travel.",
  },
];
