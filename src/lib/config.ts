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

/** The hotel's multi-cuisine restaurant, as the hotel named it (December 2026). */
export const RESTAURANT_NAME = "Re-Treat";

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
      "Hotel Ganga Imperial, Ledhupur, Near Power House, Sarnath, Varanasi, Uttar Pradesh 221007",
    mapEmbedUrl:
      process.env.NEXT_PUBLIC_HOTEL_MAP_URL ||
      "https://www.google.com/maps/search/?api=1&query=Hotel+Ganga+Imperial+Ledhupur+Sarnath+Varanasi",
  },
  // Built-in rooms: used when storage is empty or read-only, and by /api/seed. Staff edit the stored copies in the
  // admin. Room facts stay "" until the hotel approves them; inclusions list only what the description promises.
  // Deluxe, Superior and Suite rates (single / double occupancy) are from the hotel's printed tariff card
  // (November 2026). The Family Room is not on the card, so its rate is still a sample.
  rooms: [
    {
      slug: "deluxe-room",
      name: "Deluxe Room",
      text: "A warm, cove-lit room with an upholstered headboard, work desk and city view. Includes AC, Wi-Fi, TV, mini-bar and complimentary breakfast.",
      image: "/images/image-49.jpeg",
      rate: "\u20B95,000/night",
      doubleRate: "\u20B95,500/night",
      sample: true,
      ...unknownFacts(),
      inRoom: ["Air conditioning", "Wi-Fi", "Television", "Mini-bar", "Work desk", "City view"],
      services: ["Complimentary breakfast"],
    },
    {
      // Called "Premium Room" until the tariff card named it Superior; /rooms/premium-room redirects here.
      slug: "superior-room",
      previousSlugs: ["premium-room"],
      name: "Superior Room",
      text: "Extra space, brass accents and a sitting area for a more relaxed stay. Includes all Deluxe amenities plus a lounge area and premium toiletries.",
      image: "/images/image-49.jpeg",
      rate: "\u20B96,000/night",
      doubleRate: "\u20B96,500/night",
      sample: true,
      ...unknownFacts(),
      inRoom: ["Air conditioning", "Wi-Fi", "Television", "Mini-bar", "Sitting & lounge area", "Premium toiletries"],
      services: ["Complimentary breakfast"],
    },
    {
      slug: "suite",
      name: "Suite",
      text: "A separate living room, king bed and premium bath amenities for longer visits. Includes butler service, welcome drink and late checkout.",
      image: "/images/image-17.jpeg",
      rate: "\u20B96,500/night",
      doubleRate: "\u20B97,500/night",
      sample: true,
      ...unknownFacts(),
      inRoom: ["Separate living room", "King bed", "Premium bath amenities"],
      services: ["Butler service", "Welcome drink", "Late checkout"],
    },
    {
      slug: "family-room",
      name: "Family Room",
      text: "Twin beds, extra floor space and everything a family needs under one roof. Includes kids' welcome kit, extra bedding and family breakfast.",
      image: "/images/image-40.jpeg",
      rate: "\u20B95,500/night",
      sample: true,
      sampleRate: true,
      ...unknownFacts(),
      inRoom: ["Twin beds", "Extra floor space", "Extra bedding"],
      services: ["Kids\u2019 welcome kit", "Family breakfast"],
    },
  ],
  venue: {
    enabled: false,
    name: "",
    tagline: "",
    description: "",
    logo: "",
    image: "",
  },
};

export const NAV_ITEMS = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "About" },
  { href: "#rooms", label: "Rooms" },
  { href: "#amenities", label: "Amenities" },
  { href: "#events", label: "Banquet" },
  { href: "#dining", label: "Dining" },
  { href: "#gallery", label: "Gallery" },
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
  lobby: { src: "/images/image-14.jpeg", caption: "Lobby lounge with marble details", sample: true },
  guestRoom: { src: "/images/image-49.jpeg", caption: "Guest room with seating area", sample: true },
  roomDetail: { src: "/images/image-52.jpeg", caption: "Guest room interior detail", sample: true },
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
  { src: "/images/team-gm.jpeg", caption: "Dinesh Ji, General Manager" },
  { src: "/images/team-founder.jpeg", caption: "Ashfaque Ahmed, Founder" },
  { src: "/images/team-front-desk.jpeg", caption: "Front desk team" },
] as const;

/**
 * The halls shown until staff change them (Admin → Halls). They restate only what the site already says: two halls
 * (up to 300 and up to 150 guests), in-house catering, AV equipment and event coordination. Area, seating styles and
 * real photos are unknown, so those stay empty and the photo is flagged as representative.
 */
export const DEFAULT_HALLS: Hall[] = [
  {
    id: "hall-fourth-floor",
    name: "Fourth-floor banquet hall",
    slug: "fourth-floor-hall",
    location: "Fourth floor",
    capacity: "Up to 300 guests",
    area: "",
    description:
      "Our larger hall, on the fourth floor, for weddings, receptions and large gatherings of up to 300 guests.",
    idealFor: ["Weddings", "Receptions", "Corporate events", "Family functions"],
    seating: [],
    features: ["In-house catering", "AV equipment", "Dedicated event coordination"],
    image: "/images/image-48.jpeg",
    sample: true,
    active: true,
    position: 1,
    createdAt: "2026-12-12T00:00:00.000Z",
  },
  {
    id: "hall-lower-level",
    name: "Lower-level banquet hall",
    slug: "lower-level-hall",
    location: "Lower level",
    capacity: "Up to 150 guests",
    area: "",
    description: "A smaller hall on the lower level for receptions, meetings and family functions of up to 150 guests.",
    idealFor: ["Weddings", "Receptions", "Corporate events", "Family functions"],
    seating: [],
    features: ["In-house catering", "AV equipment", "Dedicated event coordination"],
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
    name: "Dinesh Ji",
    role: "General Manager",
    phone: "+91 6388360881",
    bio: "Dinesh makes sure your stay at Hotel Ganga Imperial is comfortable and easy, from the moment you arrive until you leave.",
    whatsapp: false,
    image: "/images/team-gm.jpeg",
    active: true,
    position: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: "team-md",
    name: "Bushra Ashfaque",
    role: "Managing Director",
    phone: "+91 6388360881",
    bio: "",
    whatsapp: false,
    image: "",
    active: true,
    position: 2,
    createdAt: "2026-12-01T00:00:01.000Z",
  },
  {
    id: "team-founder",
    name: "Ashfaque Ahmed",
    role: "Founder, Atlas Tour & Travels (Est. 1983)",
    phone: "+91 9616074995",
    bio: "Ashfaque started Atlas Tour & Travels in 1983 with one simple aim: to let every traveller feel the real Varanasi, from the ghats at sunrise to the Ganga Aarti at dusk.",
    whatsapp: false,
    image: "/images/team-founder.jpeg",
    active: true,
    position: 3,
    createdAt: "2026-12-01T00:00:02.000Z",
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
    position: 4,
    createdAt: "2026-12-01T00:00:03.000Z",
  },
];

export const GALLERY_IMAGES: Photo[] = [
  PHOTOS.exterior,
  PHOTOS.frontDesk,
  PHOTOS.guestRoom,
  PHOTOS.roomDetail,
  PHOTOS.pool,
  PHOTOS.banquet,
  PHOTOS.lounge,
  PHOTOS.spa,
  // Not PHOTOS.gym: its only source is 522×108 and looks blurry at gallery size.
  PHOTOS.tableTennis,
];

export const EXPERIENCE_STEPS = [
  {
    title: "A welcome that glows",
    description:
      "Our front desk team welcomes you into warm interiors, marble details and spaces made for slowing down.",
    photo: PHOTOS.frontDesk,
  },
  {
    title: "Your own quiet retreat",
    description: "Discover welcoming guest rooms, soft lighting and a little space to make yourself at home.",
    photo: PHOTOS.guestRoom,
  },
  {
    title: "Above the everyday",
    description: "Take a moment by the rooftop swimming pool, with the city stretching out beyond.",
    photo: PHOTOS.pool,
  },
  {
    title: "Room for celebration",
    description: "Bring your people together in a chandelier-lit banquet hall for life's special occasions.",
    photo: PHOTOS.banquet,
  },
];
