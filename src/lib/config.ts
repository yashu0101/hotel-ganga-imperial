import type { Hall, RoomSpecification, SiteConfig, TeamMember } from "./types";

/** Room facts the hotel has not approved yet ("" is hidden from guests and listed in the launch checklist). */
export const unknownFacts = (): RoomSpecification => ({
  size: "",
  bed: "",
  occupancy: "",
  bathroom: "",
  location: "",
  view: "",
});

/** The hotel's own tagline, as printed on its tariff card. */
export const HOTEL_TAGLINE = "Grandeur by the Ganges";

/**
 * The hotel's multi-cuisine restaurant, as the hotel named it on 14 December 2026: the short name, used as
 * "the Triveni restaurant", and the full name.
 */
export const RESTAURANT_NAME = "Triveni";
export const RESTAURANT_FULL_NAME = "Triveni Multi-Cuisine Restaurant";
/** How the dining page and the home page's dining section are headed, and the dining page's title: the full name. */
export const DINING_TITLE = RESTAURANT_FULL_NAME;
/**
 * The hotel's bar, spelled as the hotel's notes spell it (14 December 2026). The site left it out from 14 to 21
 * December 2026, while the hotel had decided not to show a bar; on 21 December it asked for the bar on /dining.
 */
export const BAR_NAME = "Re-Treat Bar";
/** The bar's own page, under /dining as the restaurant's menu is (21 December 2026). */
export const BAR_PATH = "/dining/bar";

/** The hotel's postal address in parts, for search engines (the hotel's checklist answers, December 2026). */
export const POSTAL_ADDRESS = {
  streetAddress: "Ledhupur, Near Power House",
  addressLocality: "Sarnath, Varanasi",
  addressRegion: "Uttar Pradesh",
  postalCode: "221007",
  addressCountry: "IN",
};

export const SITE_CONFIG: SiteConfig = {
  hotelName: "Hotel Ganga Imperial",
  contact: {
    // From the hotel's printed tariff card (November 2026); deployment env vars can override them.
    // The card gives two mobiles: the first is the main and WhatsApp number, the second is shown beside it. The
    // hotel's checklist answers (December 2026) added a third reservations number.
    phone: process.env.NEXT_PUBLIC_HOTEL_PHONE || "+91 96218 50293",
    phone2: process.env.NEXT_PUBLIC_HOTEL_PHONE_2 || "+91 96218 50294",
    phone3: process.env.NEXT_PUBLIC_HOTEL_PHONE_3 || "+91 96218 50292",
    whatsapp: process.env.NEXT_PUBLIC_HOTEL_WHATSAPP || "919621850293",
    email: process.env.NEXT_PUBLIC_HOTEL_EMAIL || "reservation.hgi1@gmail.com",
    address:
      process.env.NEXT_PUBLIC_HOTEL_ADDRESS ||
      `Hotel Ganga Imperial, ${POSTAL_ADDRESS.streetAddress}, ${POSTAL_ADDRESS.addressLocality}, ${POSTAL_ADDRESS.addressRegion} ${POSTAL_ADDRESS.postalCode}`,
    mapEmbedUrl:
      process.env.NEXT_PUBLIC_HOTEL_MAP_URL ||
      "https://www.google.com/maps/search/?api=1&query=Hotel+Ganga+Imperial+Ledhupur+Sarnath+Varanasi",
  },
  // Built-in rooms: used when storage is empty or read-only, and by /api/seed. Staff edit the stored copies in the
  // admin. Room facts stay "" until the hotel approves them; inclusions list only what the description promises.
  // Rates and photos are the hotel's own (14 December 2026): one rate per room, before GST, which replaced the
  // printed tariff card's single / double rates, and the hotel's photos of each room type.
  rooms: [
    {
      slug: "deluxe-room",
      name: "Deluxe Room",
      tagline: "Quiet comfort for work and rest",
      text: "A comfortable room with soft cove lighting, an upholstered headboard and a work desk, suited to leisure and business stays alike.",
      image: "/images/room-deluxe.jpeg",
      photos: [],
      rate: "\u20B94,000/night",
      sample: false,
      ...unknownFacts(),
      inRoom: ["Air conditioning", "Wi-Fi", "Television", "Work desk"],
      services: ["Complimentary breakfast"],
    },
    {
      // The tariff card called it Superior Room; the hotel named it Premium Room again on 14 December 2026, so
      // /rooms/superior-room redirects here.
      slug: "premium-room",
      previousSlugs: ["superior-room"],
      name: "Premium Room",
      tagline: "Room to sit back and unwind",
      text: "More spacious than the Deluxe Room, with a sitting area and warm wood finishes. It includes everything in the Deluxe Room, plus premium toiletries.",
      // Its own photo: the Deluxe Room's must never be shown for a second room type.
      image: "/images/room-premium.jpeg",
      photos: [],
      rate: "\u20B95,000/night",
      sample: false,
      ...unknownFacts(),
      inRoom: ["Air conditioning", "Wi-Fi", "Television", "Sitting area", "Premium toiletries"],
      services: ["Complimentary breakfast"],
    },
    {
      slug: "suite",
      name: "Suite",
      tagline: "A living room of your own",
      text: "A suite with a separate living room beside the bedroom, giving you space to relax or work on a longer stay, with premium bath amenities and a welcome drink.",
      image: "/images/room-suite.jpeg",
      photos: ["/images/room-suite-lounge.jpeg"],
      rate: "\u20B97,500/night",
      sample: false,
      ...unknownFacts(),
      inRoom: ["Separate living room", "Premium bath amenities"],
      services: ["Welcome drink", "Late check-out, subject to availability"],
    },
    {
      slug: "family-room",
      name: "Family Room",
      // The hotel's photo of this room shows a double and a single bed (to be confirmed with the hotel). City view,
      // king bed, butler service and the children's kit were taken out on 17 December 2026 until the hotel confirms them.
      tagline: "Space for everyone together",
      text: "A spacious room with a double bed, a single bed and plenty of floor space, so the family can stay together in comfort.",
      image: "/images/room-family.jpeg",
      photos: [],
      rate: "\u20B96,000/night",
      sample: false,
      ...unknownFacts(),
      inRoom: ["Double bed and single bed", "Extra floor space", "Extra bedding"],
      services: ["Complimentary breakfast"],
    },
  ],
};

/**
 * What each of the hotel's numbers is for, shown beside it on the Contact page ("Front desk · calls and WhatsApp").
 * Matched by number, so a number set by an environment variable that is not listed here shows only "Calls".
 */
export const PHONE_PURPOSES: readonly { number: string; purpose: string }[] = [
  // The front desk's team card and the WhatsApp line use it.
  { number: "+91 96218 50293", purpose: "Front desk" },
  // The second mobile on the hotel's printed tariff card.
  { number: "+91 96218 50294", purpose: "Reservations" },
  // Given as a reservations number in the hotel's checklist answers (December 2026).
  { number: "+91 96218 50292", purpose: "Reservations" },
];

export type SocialNetwork = "instagram" | "facebook" | "youtube" | "pinterest";

/** An https address, or "" when the value is missing or isn't one, so a typo never becomes a broken link. */
function httpsUrl(value: string | undefined): string {
  try {
    const url = new URL((value ?? "").trim());
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * The hotel's social media pages, in the order the footer shows them. The hotel hasn't given any yet (December 2026),
 * so each comes only from its environment variable: the footer shows the ones that are set, and the admin launch
 * checklist asks for them while none is. Never fill one in without the hotel's own address.
 */
export const SOCIAL_LINKS: readonly { network: SocialNetwork; label: string; url: string }[] = [
  { network: "instagram", label: "Instagram", url: httpsUrl(process.env.NEXT_PUBLIC_HOTEL_INSTAGRAM) },
  { network: "facebook", label: "Facebook", url: httpsUrl(process.env.NEXT_PUBLIC_HOTEL_FACEBOOK) },
  { network: "youtube", label: "YouTube", url: httpsUrl(process.env.NEXT_PUBLIC_HOTEL_YOUTUBE) },
  { network: "pinterest", label: "Pinterest", url: httpsUrl(process.env.NEXT_PUBLIC_HOTEL_PINTEREST) },
];

export type Photo = { src: string; caption: string; sample: boolean };

/**
 * One entry per photo. Components read alt text, captions and the sample flag from here, so a photo is never
 * described as two different places. `sample: true` marks representative imagery: guests must see a
 * "Representative photo" disclosure wherever it appears.
 */
export const PHOTOS = {
  exterior: { src: "/images/image-43.jpeg", caption: "Hotel exterior at night", sample: false },
  // The hotel's own photo of its front desk team (published with the client's approval, December 2026); cropped
  // to 4:3 from the top so the tour and gallery frames keep everyone's head in view.
  frontDesk: { src: "/images/front-desk.jpeg", caption: "Our front desk team", sample: false },
  // The hotel's own photos (14 December 2026), resized for the web; the Premium Room's is cropped to leave out a
  // reflection in the mirror.
  lobby: { src: "/images/lobby.jpeg", caption: "Lobby lounge", sample: false },
  roomDeluxe: { src: "/images/room-deluxe.jpeg", caption: "Deluxe Room", sample: false },
  roomPremium: { src: "/images/room-premium.jpeg", caption: "Premium Room with sitting chairs", sample: false },
  roomSuite: { src: "/images/room-suite.jpeg", caption: "Suite bedroom", sample: false },
  roomSuiteLounge: { src: "/images/room-suite-lounge.jpeg", caption: "Suite sitting area", sample: false },
  roomFamily: { src: "/images/room-family.jpeg", caption: "Family Room with a double and a single bed", sample: false },
  roomTwin: { src: "/images/room-twin.jpeg", caption: "Guest room with twin beds", sample: false },
  pool: { src: "/images/image-23.jpeg", caption: "Rooftop swimming pool", sample: true },
  banquet: { src: "/images/image-48.jpeg", caption: "Banquet hall", sample: true },
  lounge: { src: "/images/image-51.jpeg", caption: "Dining and lounge area", sample: true },
  spa: { src: "/images/image-50.jpeg", caption: "Spa treatment room", sample: true },
  gym: { src: "/images/image-53.jpeg", caption: "Fitness room", sample: true },
  tableTennis: { src: "/images/image-54.jpeg", caption: "Table tennis", sample: true },
} satisfies Record<string, Photo>;

/** Images that are drawings rather than photographs, so their disclosure says "illustration". */
export const ILLUSTRATION_IMAGES: readonly string[] = ["/images/image-40.jpeg"];

/**
 * Square photos for the Contact page's team cards (the hotel's own, published with the client's approval, December
 * 2026). Staff choose from these in Admin → Team; a new photo is added here by a developer.
 */
export const TEAM_PHOTOS = [
  { src: "/images/team-managing-director.jpeg", caption: "Shubham Gupta, Managing Director" },
  { src: "/images/team-gm.jpeg", caption: "Dinesh Singh Rathore, General Manager" },
  { src: "/images/team-front-desk.jpeg", caption: "Front desk team" },
] as const;

/**
 * The hotel's founder, shown above "Meet our team" on the home and Contact pages (the hotel's text and framed portrait,
 * 14 December 2026). Not a team card: he has no phone line for guests. Ganga Steels has no year in the hotel's text.
 */
export const FOUNDER = {
  name: "Mr. Dilip Gupta",
  title: "Founder and Business Leader",
  photo: { src: "/images/founder-dilip-gupta.jpeg", width: 1181, height: 1331 },
  story: [
    "With a vision built on entrepreneurship, dedication and long-term growth, Mr. Dilip Gupta has established a business legacy spanning trading, steel and hospitality. Beginning with Ganga Trading Company in 1998, his entrepreneurial journey reflects a commitment to business development and creating lasting value.",
    "With Ganga Steels and the establishment of Hotel Ganga Imperial in 2026, he continues to expand this legacy into new industries, bringing together experience, ambition and a vision for the future.",
  ],
  ventures: [
    { name: "Ganga Trading Company", since: "1998" },
    { name: "Ganga Steels", since: "" },
    { name: "Hotel Ganga Imperial", since: "2026" },
  ],
  motto: "A Legacy of Trust. A Vision for Tomorrow.",
} as const;

/**
 * The halls shown until staff change them (Admin → Halls), named by the hotel on 14 December 2026: Trisul and Tarang
 * (first written "Trang"; the hotel corrected the spelling on 21 December 2026, see STORED_HALLS in db.ts).
 * Otherwise they restate only what the site already says: two halls (up to 300 and up to 150 guests) and in-house
 * catering (AV equipment and event coordination were taken out on 17 December 2026 until the hotel confirms them).
 * Area, seating styles and real photos are unknown, so those stay empty and the photo is flagged as representative.
 */
export const DEFAULT_HALLS: Hall[] = [
  {
    id: "hall-fourth-floor",
    name: "Trisul",
    slug: "trisul",
    location: "Fourth floor",
    capacity: "Up to 300 guests",
    area: "",
    description: "Our larger hall, suited to weddings, receptions and other large gatherings.",
    idealFor: ["Weddings", "Receptions", "Corporate events", "Family functions"],
    seating: [],
    features: ["In-house catering"],
    image: "/images/image-48.jpeg",
    sample: true,
    active: true,
    position: 1,
    createdAt: "2026-12-12T00:00:00.000Z",
  },
  {
    id: "hall-lower-level",
    name: "Tarang",
    slug: "tarang",
    location: "Lower level",
    capacity: "Up to 150 guests",
    area: "",
    description: "Our smaller hall, suited to receptions, meetings and family functions.",
    idealFor: ["Weddings", "Receptions", "Corporate events", "Family functions"],
    seating: [],
    features: ["In-house catering"],
    image: "/images/image-48.jpeg",
    sample: true,
    active: true,
    position: 2,
    createdAt: "2026-12-12T00:00:00.000Z",
  },
];

/** The team shown until staff change it (Admin → Team). Fixed ids, so the seed is recognisable and never doubled. */
export const DEFAULT_TEAM: TeamMember[] = [
  {
    id: "team-gm",
    name: "Dinesh Singh Rathore",
    role: "General Manager",
    phone: "+91 72688 95995",
    bio: "Dinesh makes sure your stay at Hotel Ganga Imperial is comfortable and easy, from the moment you arrive until you leave.",
    whatsapp: false,
    image: "/images/team-gm.jpeg",
    active: true,
    position: 2,
    createdAt: "2026-12-01T00:00:00.000Z",
  },
  {
    // Joined the site on 14 December 2026, in place of the travel partner's founder: see TEAM in db.ts.
    // Not "team-md": that id belongs to the travel site's Managing Director, whom db.ts removes.
    id: "team-managing-director",
    name: "Shubham Gupta",
    role: "Managing Director",
    phone: "+91 96218 50291",
    bio: [
      "Shubham Gupta, Managing Director of Hotel Ganga Imperial, brings a vision of refined hospitality, exceptional guest experiences and contemporary luxury. With an academic background in Chartered Accountancy, he combines financial insight, strategic thinking and a detail-oriented approach to business management.",
      "His vision is to establish Hotel Ganga Imperial as a distinguished hospitality destination in Varanasi, where timeless Indian traditions meet modern elegance. Under his leadership, the hotel is committed to delivering personalised service, superior comfort and memorable experiences to every guest.",
      "Driven by a commitment to excellence, innovation and guest satisfaction, Shubham Gupta aims to create a hospitality experience that reflects the cultural richness of Varanasi while embracing the standards of modern luxury.",
      "His philosophy: “Excellence in every detail, warmth in every welcome, and an unforgettable experience in every stay.”",
    ].join("\n\n"),
    whatsapp: false,
    image: "/images/team-managing-director.jpeg",
    active: true,
    position: 1,
    createdAt: "2026-12-14T00:00:00.000Z",
  },
  {
    id: "team-front-desk",
    name: "Our front desk team",
    role: "Reception and reservations",
    phone: "+91 96218 50293",
    bio: "A dedicated team ensuring a warm welcome at every stay, from your first enquiry to check-out.",
    whatsapp: true,
    image: "/images/team-front-desk.jpeg",
    active: true,
    position: 3,
    createdAt: "2026-12-01T00:00:03.000Z",
  },
];

/**
 * The home page gallery. It stays hidden until it holds at least GALLERY_MINIMUM real photos (the research found a
 * gallery of samples repeating the facilities hurts more than it helps); add the hotel's photos here as they arrive.
 */
// Nine photos: the first is shown at double size, so the four-column grid ends on a full row (2×2 + 8).
export const GALLERY_IMAGES: Photo[] = [
  PHOTOS.exterior,
  PHOTOS.frontDesk,
  PHOTOS.lobby,
  PHOTOS.roomDeluxe,
  PHOTOS.roomPremium,
  PHOTOS.roomSuite,
  PHOTOS.roomSuiteLounge,
  PHOTOS.roomFamily,
  PHOTOS.roomTwin,
];
export const GALLERY_MINIMUM = 8;

/** The photos staff can add to a room's page under Admin → Room Types (More photos). A new photo needs a developer. */
export const ROOM_PHOTOS: readonly Photo[] = [
  PHOTOS.roomDeluxe,
  PHOTOS.roomPremium,
  PHOTOS.roomSuite,
  PHOTOS.roomSuiteLounge,
  PHOTOS.roomFamily,
  PHOTOS.roomTwin,
];

/**
 * Approximate road distances from the hotel in Ledhupur, Sarnath (25.3608° N, 83.0426° E), nearest first: the
 * straight-line distance × ~1.3, the ratio of the 8.7 km road distance to Varanasi Junction (November 2026). These are
 * the developer's estimates, not the hotel's checked figures, so pages present them as approximate.
 */
export const LANDMARKS = [
  { name: "Dhamek Stupa, Sarnath", distance: "4 km" },
  { name: "Kashi Vishwanath Temple", distance: "8 km" },
  { name: "Varanasi Junction railway station", distance: "9 km" },
  { name: "Dashashwamedh Ghat", distance: "9 km" },
  { name: "Banaras Hindu University", distance: "13 km" },
  { name: "Lal Bahadur Shastri Airport", distance: "26 km" },
] as const;

/** The UNESCO decision inscribing the "Ancient Buddhist Site, Sarnath, Varanasi" (25 July 2026). */
export const UNESCO_SARNATH_URL = "https://whc.unesco.org/en/decisions/9171";

/** The site of the hotel's travel partner, Atlas Tour & Travels (live since 27 November 2026). */
export const TRAVEL_PARTNER_URL = "https://atlastravelvns.com";
