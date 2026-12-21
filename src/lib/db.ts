import fs from "fs";
import path from "path";
import type {
  NotificationJob,
  Enquiry,
  Booking,
  Offer,
  Room,
  BanquetPackage,
  DiningOption,
  Review,
  TeamMember,
  Hall,
  DB,
  HotelSettings,
  AuditEntry,
} from "./types";
import { DEFAULT_HALLS, DEFAULT_TEAM, SITE_CONFIG } from "./config";
import { DEFAULT_SETTINGS } from "./hotel-content";
import { houseHours } from "./time-format";
import { slugify } from "./validation";

// Storage has two interchangeable backends with identical behaviour:
//   - Postgres (Neon) when DATABASE_URL is set, e.g. on Vercel;
//   - data/db.json otherwise, for local development.
// Collections share one generic implementation (below) so both backends apply the same fields,
// ordering and update semantics. Bookings and the notification outbox are written together
// atomically and keep their own code.
const IS_POSTGRES = !!process.env.DATABASE_URL;

/** Thrown when the JSON file cannot be written, e.g. on a read-only serverless filesystem. */
export class StorageUnavailableError extends Error {
  constructor() {
    // Staff read this when a save fails (the developer's fix: set DATABASE_URL in production).
    super(
      "Changes can't be saved right now because the website's database isn't connected. Nothing was saved. Please contact your website developer.",
    );
    this.name = "StorageUnavailableError";
  }
}
/** A change that clashes with stored content, which staff can fix in the form. Admin routes answer 409. */
export class ConflictError extends Error {}

// Loaded on first use, so the JSON store never loads the Postgres client. The cast keeps its types: a bare require()
// is `any`, which would leave every query below unchecked.
function getSQL() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { neon } = require("@neondatabase/serverless") as typeof import("@neondatabase/serverless");
  return neon(process.env.DATABASE_URL!);
}

// ============================================================
// JSON file
// ============================================================
// HOTEL_DB_FILE (relative to the project) lets end-to-end tests use a throwaway copy instead of data/db.json. The
// default path stays static so file tracing ships only data/db.json; the override is excluded from tracing.
const DB_PATH = process.env.HOTEL_DB_FILE
  ? path.join(/*turbopackIgnore: true*/ process.cwd(), process.env.HOTEL_DB_FILE)
  : path.join(process.cwd(), "data", "db.json");
const emptyDB = (): DB => ({
  enquiries: [],
  bookings: [],
  offers: [],
  banquetPackages: [],
  diningOptions: [],
  reviews: [],
  teamMembers: DEFAULT_TEAM.map(m => ({ ...m })),
  halls: DEFAULT_HALLS.map(h => ({ ...h })),
  notificationJobs: [],
  config: { ...SITE_CONFIG, rooms: SITE_CONFIG.rooms.map(r => ({ ...r })) },
});

function readDB(): DB {
  let data: DB;
  try {
    data = JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; // A corrupt file is never overwritten.
    data = emptyDB();
    try {
      writeDB(data);
    } catch (e) {
      if (!(e instanceof StorageUnavailableError)) throw e;
    }
    return normalizeRooms(data);
  }
  for (const key of [
    "enquiries",
    "bookings",
    "offers",
    "banquetPackages",
    "diningOptions",
    "reviews",
    "notificationJobs",
  ] as const)
    data[key] ??= [];
  data.config ??= emptyDB().config;
  // Stores from before the team section start with the default team; after that, staff edits are kept as they are.
  data.teamMembers ??= DEFAULT_TEAM.map(m => ({ ...m }));
  // People stored before bios and the WhatsApp switch existed get the default person's values (or none).
  data.teamMembers = data.teamMembers.map(m => {
    const base = DEFAULT_TEAM.find(d => d.id === m.id);
    return { ...m, bio: m.bio ?? base?.bio ?? "", whatsapp: m.whatsapp ?? base?.whatsapp ?? false };
  });
  if (data.teamMembers.some(m => m.id === REPLACED_TEAM_ID)) {
    const kept = data.teamMembers.filter(m => m.id !== REPLACED_TEAM_ID);
    data.teamMembers = [...kept, ...JOINED_TEAM.filter(j => !kept.some(m => m.id === j.id)).map(m => ({ ...m }))];
  }
  if (UPDATED_GM) {
    const gm = UPDATED_GM;
    data.teamMembers = data.teamMembers.map(m =>
      m.id !== gm.id
        ? m
        : {
            ...m,
            name: m.name === OLD_GM.name ? gm.name : m.name,
            phone: (m.phone ?? "").replace(/\D/g, "") === OLD_GM.phoneDigits ? gm.phone : m.phone,
          },
    );
  }
  // Stores from before the halls start with the default halls; an existing list, even an empty one, is kept.
  data.halls ??= DEFAULT_HALLS.map(h => ({ ...h }));
  // Content first stored takes today's values once, field by field (see ContentUpdate; rooms in normalizeRooms).
  for (const def of [OFFERS, BANQUET, DINING, TEAM, HALLS])
    if (def.content) updateContent(data[def.jsonKey] as unknown as Values[], def.content, item => item.id);
  data.bookings = data.bookings.map(withCouponFields);
  return normalizeRooms(data);
}

function writeDB(data: DB): void {
  const temporaryPath = DB_PATH + "." + crypto.randomUUID() + ".tmp";
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(temporaryPath, DB_PATH);
  } catch (error) {
    if (["EROFS", "EACCES", "EPERM"].includes((error as NodeJS.ErrnoException).code || ""))
      throw new StorageUnavailableError();
    throw error;
  } finally {
    if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
  }
}

// ============================================================
// Generic collections (enquiries, offers, banquet packages, dining options, reviews)
// ============================================================
interface Field {
  key: string;
  column: string;
  encode?: (v: unknown) => unknown;
  decode?: (v: unknown) => unknown;
}
interface CollectionDef {
  table: string;
  jsonKey: "enquiries" | "offers" | "banquetPackages" | "diningOptions" | "reviews" | "teamMembers" | "halls";
  newestFirst: boolean;
  fields: Field[];
  /** Idempotent Postgres migrations run once per process before first use (columns added after launch). */
  migrations?: string[];
  /** Content first stored, brought up to date once in both stores (see `ContentUpdate`). */
  content?: ContentUpdate;
}
const f = (key: string, column = key, codec: Partial<Pick<Field, "encode" | "decode">> = {}): Field => ({
  key,
  column,
  ...codec,
});
const jsonList = {
  encode: (v: unknown) => JSON.stringify(v ?? []),
  decode: (v: unknown) => JSON.parse((v as string) || "[]"),
};
const sqlText = (value: string) => "'" + value.replaceAll("'", "''") + "'";

// ============================================================
// Content first stored, brought up to date once (18 December 2026)
// ============================================================
/**
 * Rooms, halls, banquet packages, dining options and offers are stored, so changes to the built-in content (config.ts,
 * data/db.json, /api/seed) reach only stores made after them. Production still held what /api/seed stored on 24
 * October 2026, with the room photos the 28 November upgrade chose (representative pictures), and the halls as first
 * created. Each record lists those stored values (`was`); a field takes today's value once, only while it still holds
 * the stored one, so whatever staff change stands.
 */
type Values = Record<string, unknown>;
interface ContentUpdate {
  /** `key` is the record's id (a room's name). `now` is undefined when the built-in content no longer has it. */
  records: { key: string; was: Values; now: Values | undefined }[];
  /** A field that changes only while another already holds today's value: a sample flag follows its photo or price. */
  follows?: Record<string, string>;
  /** Fields no two records share, ignoring case: today's value is not taken from another record. */
  unique?: string[];
}
const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sqlValue = (value: unknown) =>
  typeof value === "boolean" || typeof value === "number"
    ? String(value)
    : sqlText(typeof value === "string" ? value : JSON.stringify(value));
/**
 * The changed fields of each record, in the order `was` lists them, with today's values and the field each follows.
 * A field whose new value, or whose followed field's, the built-in content doesn't give is left as it is.
 */
const contentChanges = (update: ContentUpdate) =>
  update.records.flatMap(({ key, was, now }) =>
    now
      ? Object.entries(was)
          .map(([field, old]) => ({ key, field, old, now, follows: update.follows?.[field] }))
          .filter(
            ({ field, old, follows }) =>
              now[field] != null && !sameValue(old, now[field]) && (!follows || now[follows] != null),
          )
      : [],
  );
/** Postgres: one statement per changed field, guarded by the stored value (and by the field it follows). */
function contentStatements(update: ContentUpdate, table: string, keyColumn: string, column: (field: string) => string) {
  return contentChanges(update).map(({ key, field, old, now, follows }) => {
    const name = column(field),
      value = sqlValue(now[field]);
    return (
      `UPDATE ${table} SET ${name} = ${value} WHERE ${keyColumn} = ${sqlText(key)} AND ${name} = ${sqlValue(old)}` +
      (follows ? ` AND ${column(follows)} = ${sqlValue(now[follows])}` : "") +
      (update.unique?.includes(field)
        ? ` AND NOT EXISTS (SELECT 1 FROM ${table} WHERE lower(${name}) = lower(${value}))`
        : "")
    );
  });
}
/** JSON: the same changes, made in place on the records `keyOf` finds. */
function updateContent(items: Values[], update: ContentUpdate, keyOf: (item: Values) => unknown) {
  for (const { key, field, old, now, follows } of contentChanges(update)) {
    const item = items.find(i => keyOf(i) === key);
    const taken = (value: unknown) =>
      items.some(other => other !== item && String(other[field]).toLowerCase() === String(value).toLowerCase());
    if (
      item &&
      sameValue(item[field], old) &&
      (!follows || sameValue(item[follows], now[follows])) &&
      !(update.unique?.includes(field) && taken(now[field]))
    )
      item[field] = now[field];
  }
}

const builtInRoom = (name: string): Values | undefined => {
  const room = SITE_CONFIG.rooms.find(r => r.name === name);
  return room && { ...room, sampleRate: room.sampleRate ?? false, previousSlugs: room.previousSlugs ?? [] };
};
const STORED_ROOMS: ContentUpdate = {
  follows: { sample: "image", sampleRate: "rate" },
  records: [
    {
      key: "Deluxe Room",
      now: builtInRoom("Deluxe Room"),
      was: {
        text: "A warm, cove-lit room with an upholstered headboard, work desk and city view. Includes AC, Wi-Fi, TV, mini-bar and complimentary breakfast.",
        image: "/images/image-49.jpeg",
        rate: "₹3,000/night",
        sample: true,
        sampleRate: true,
        inRoom: ["Air conditioning", "Wi-Fi", "Television", "Mini-bar", "Work desk", "City view"],
      },
    },
    {
      key: "Premium Room",
      now: builtInRoom("Premium Room"),
      was: {
        text: "Extra space, brass accents and a sitting area for a more relaxed stay. Includes all Deluxe amenities plus a lounge area and premium toiletries.",
        // The 28 November upgrade gave it the Deluxe Room's sample photo.
        image: "/images/image-49.jpeg",
        rate: "₹4,500/night",
        sample: true,
        sampleRate: true,
        inRoom: ["Air conditioning", "Wi-Fi", "Television", "Mini-bar", "Sitting & lounge area", "Premium toiletries"],
        previousSlugs: [],
      },
    },
    {
      key: "Suite",
      now: builtInRoom("Suite"),
      was: {
        text: "A separate living room, king bed and premium bath amenities for longer visits. Includes butler service, welcome drink and late checkout.",
        image: "/images/image-17.jpeg",
        rate: "₹8,000/night",
        sample: true,
        sampleRate: true,
        inRoom: ["Separate living room", "King bed", "Premium bath amenities"],
        services: ["Butler service", "Welcome drink", "Late checkout"],
      },
    },
    {
      key: "Family Room",
      now: builtInRoom("Family Room"),
      was: {
        text: "Twin beds, extra floor space and everything a family needs under one roof. Includes kids welcome kit, extra bedding and family breakfast.",
        image: "/images/image-40.jpeg",
        rate: "₹5,500/night",
        sample: true,
        sampleRate: true,
        inRoom: ["Twin beds", "Extra floor space", "Extra bedding"],
        services: ["Kids’ welcome kit", "Family breakfast"],
      },
    },
  ],
};
const builtInHall = (id: string) => DEFAULT_HALLS.find(h => h.id === id) as Values | undefined;
const STORED_HALLS: ContentUpdate = {
  unique: ["name", "slug"],
  records: [
    ...(
      [
        [
          "hall-fourth-floor",
          "Fourth-floor banquet hall",
          "fourth-floor-hall",
          "Our larger hall, on the fourth floor, for weddings, receptions and large gatherings of up to 300 guests.",
        ],
        [
          "hall-lower-level",
          "Lower-level banquet hall",
          "lower-level-hall",
          "A smaller hall on the lower level for receptions, meetings and family functions of up to 150 guests.",
        ],
      ] as const
    ).map(([key, name, slug, description]) => ({
      key,
      now: builtInHall(key),
      was: { name, slug, description, features: ["In-house catering", "AV equipment", "Dedicated event coordination"] },
    })),
    // 21 December 2026: the hotel spells the smaller hall "Tarang". Stores that took "Trang" from the 18 December
    // update move on to it (its old address redirects in next.config.ts); a name staff gave it stays.
    { key: "hall-lower-level", now: builtInHall("hall-lower-level"), was: { name: "Trang", slug: "trang" } },
  ],
};
// Banquet packages have no price until the hotel gives one ("Price on request").
const STORED_PACKAGES: ContentUpdate = {
  records: [
    {
      key: "banq-001",
      was: {
        description:
          "Ideal for small gatherings and birthday parties. Includes basic hall decoration, sound system and standard catering.",
        price: "₹75,000",
        includes: ["Hall rental", "Basic decoration", "Sound system", "Standard catering", "Valet parking"],
      },
      now: {
        description: "Suited to birthday parties and smaller family gatherings.",
        price: "",
        includes: ["Hall rental", "Hall decoration", "Sound system", "Catering"],
      },
    },
    {
      key: "banq-002",
      was: {
        description:
          "Perfect for wedding receptions and corporate events. Includes premium decoration, DJ, catering and photography.",
        price: "₹1,50,000",
        includes: [
          "Hall rental",
          "Premium decoration",
          "DJ & sound",
          "Premium catering",
          "Photography",
          "Valet parking",
          "Stage setup",
        ],
      },
      now: {
        description: "Suited to wedding receptions and corporate events.",
        price: "",
        includes: ["Hall rental", "Hall decoration", "Sound system", "Catering", "Stage set-up"],
      },
    },
    {
      key: "banq-003",
      was: {
        description:
          "The complete celebration experience. Everything in Gold plus luxury flower decoration, videography, live music and bridal suite.",
        price: "₹2,50,000",
        includes: [
          "Hall rental",
          "Luxury decoration",
          "Live music & DJ",
          "Gourmet catering",
          "Photography & videography",
          "Bridal suite",
          "Valet parking",
          "Stage & lighting",
          "Welcome drinks",
        ],
      },
      now: {
        description: "Everything in the Gold Package, plus floral decoration.",
        price: "",
        includes: ["Hall rental", "Floral decoration", "Sound system", "Catering", "Stage and lighting"],
      },
    },
  ],
};
// Event catering's price is the hotel's own (December 2026), so it is no longer a sample once it shows that price.
const STORED_DINING: ContentUpdate = {
  follows: { sample: "price" },
  records: [
    { key: "din-001", was: { price: "₹500/person" }, now: { price: "₹500 per person" } },
    { key: "din-002", was: { price: "₹600/person" }, now: { price: "₹600 per person" } },
    {
      key: "din-003",
      was: {
        name: "Dinner - A La Carte",
        description:
          "Evening dining with seasonal menus, local specialties and international cuisine in a candle-lit restaurant.",
        price: "₹800–1,500/person",
      },
      now: {
        name: "À la carte",
        description: "An evening menu of Indian specialities and international dishes, ordered à la carte.",
        price: "₹800–₹1,500 per person",
      },
    },
    {
      key: "din-004",
      was: {
        description: "Full menu delivered to your room 24 hours a day. Order anything from snacks to full meals.",
        price: "₹300–1,200",
      },
      now: {
        description: "Snacks and full meals served in your room between 6 am and 10:30 pm.",
        price: "₹300–₹1,200",
      },
    },
    {
      key: "din-005",
      was: {
        description:
          "Custom catering packages for banquet events, weddings and private parties. Veg and non-veg menus available.",
        price: "₹800/plate onwards",
        sample: true,
      },
      now: {
        description:
          "Tailored catering for weddings, banquets and private parties, with vegetarian and non-vegetarian menus.",
        price: "From ₹1,000 per plate",
        sample: false,
      },
    },
  ],
};
// The sample offers are switched off (the hotel runs offers "as per need"); one staff approved (sample unticked) stays on.
const STORED_OFFERS: ContentUpdate = {
  follows: { active: "sample" },
  records: [
    {
      key: "offer-001",
      was: { description: "Book 30 days in advance and get 20% off on all room types.", active: true },
      now: {
        description:
          "Send your request at least 30 days before you arrive. If your stay qualifies, we apply the discount when we confirm your rate.",
        active: false,
        sample: true,
      },
    },
    {
      key: "offer-002",
      was: { description: "Special weekend rates - stay Friday to Sunday and save.", active: true },
      now: {
        description:
          "Reduced rates for a two-night weekend stay, Friday to Sunday. We confirm your rate when we reply to your request.",
        active: false,
        sample: true,
      },
    },
    {
      key: "offer-003",
      was: { description: "Suite with complimentary spa, breakfast and room decoration." },
      now: { description: "A stay in our Suite, with the room decorated for the occasion." },
    },
  ],
};
// The Managing Director's bio as first stored (14 December 2026), before its grammar edit.
const STORED_TEAM: ContentUpdate = {
  records: [
    {
      key: "team-managing-director",
      now: DEFAULT_TEAM.find(m => m.id === "team-managing-director") as Values | undefined,
      was: {
        bio: [
          "Shubham Gupta, Managing Director of Hotel Ganga Imperial, brings a vision of refined hospitality, exceptional guest experiences, and contemporary luxury. With an academic background in Chartered Accountancy, he combines financial insight, strategic thinking, and a detail-oriented approach to business management.",
          "His vision is to establish Hotel Ganga Imperial as a distinguished hospitality destination in Varanasi, where timeless Indian traditions meet modern elegance. Under his leadership, the hotel is committed to delivering personalized service, superior comfort, and memorable experiences to every guest.",
          "Driven by a commitment to excellence, innovation, and guest satisfaction, Shubham Gupta aims to create a hospitality experience that reflects the cultural richness of Varanasi while embracing the standards of modern luxury.",
          "His philosophy: “Excellence in every detail, warmth in every welcome, and an unforgettable experience in every stay.”",
        ].join("\n\n"),
      },
    },
  ],
};

const ENQUIRIES: CollectionDef = {
  table: "enquiries",
  jsonKey: "enquiries",
  newestFirst: true,
  fields: [
    ...["name", "phone", "email", "type", "guests", "checkin", "checkout", "message", "status"].map(k => f(k)),
    f("deletedAt", "deleted_at", { decode: v => (v ? String(v) : undefined) }),
  ],
  migrations: ["ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS deleted_at TEXT"],
};
const OFFERS: CollectionDef = {
  table: "offers",
  jsonKey: "offers",
  content: STORED_OFFERS,
  newestFirst: true,
  fields: [
    f("title"),
    f("description"),
    f("discount"),
    f("code", "code", { decode: v => (v as string | null) ?? "" }),
    f("validFrom", "valid_from"),
    f("validTo", "valid_to"),
    f("active"),
    f("minAdvanceDays", "min_advance_days", { decode: v => Number(v ?? 0) }),
    f("minNights", "min_nights", { decode: v => Number(v ?? 0) }),
    f("sample", "sample", { decode: v => !!v }),
  ],
  migrations: [
    "ALTER TABLE offers ADD COLUMN IF NOT EXISTS code TEXT DEFAULT ''",
    // Columns added after launch are added without a default first, so the rows stored before (and only those) are
    // NULL and get the seeded content's values once: its conditions, and the sample flag for the seeded offers.
    "ALTER TABLE offers ADD COLUMN IF NOT EXISTS min_advance_days INT",
    "UPDATE offers SET min_advance_days = CASE WHEN id = 'offer-001' THEN 30 ELSE 0 END WHERE min_advance_days IS NULL",
    "ALTER TABLE offers ALTER COLUMN min_advance_days SET DEFAULT 0",
    "ALTER TABLE offers ADD COLUMN IF NOT EXISTS min_nights INT",
    "UPDATE offers SET min_nights = CASE WHEN id = 'offer-002' THEN 2 ELSE 0 END WHERE min_nights IS NULL",
    "ALTER TABLE offers ALTER COLUMN min_nights SET DEFAULT 0",
    "ALTER TABLE offers ADD COLUMN IF NOT EXISTS sample BOOLEAN",
    "UPDATE offers SET sample = (id IN ('offer-001', 'offer-002', 'offer-003')) WHERE sample IS NULL",
    "ALTER TABLE offers ALTER COLUMN sample SET DEFAULT false",
  ],
};
const BANQUET: CollectionDef = {
  table: "banquet_packages",
  jsonKey: "banquetPackages",
  content: STORED_PACKAGES,
  newestFirst: false,
  fields: [
    f("name"),
    f("description"),
    f("capacity"),
    f("price"),
    f("includes", "includes", jsonList),
    f("active"),
    f("sample", "sample", { decode: v => !!v }),
  ],
  // Seeded packages (stored before this column existed) are flagged as samples once.
  migrations: [
    "ALTER TABLE banquet_packages ADD COLUMN IF NOT EXISTS sample BOOLEAN",
    "UPDATE banquet_packages SET sample = (id IN ('banq-001', 'banq-002', 'banq-003')) WHERE sample IS NULL",
    "ALTER TABLE banquet_packages ALTER COLUMN sample SET DEFAULT false",
  ],
};
const DINING: CollectionDef = {
  table: "dining_options",
  jsonKey: "diningOptions",
  content: STORED_DINING,
  newestFirst: false,
  fields: [
    f("name"),
    f("description"),
    f("price"),
    f("category"),
    f("active"),
    f("sample", "sample", { decode: v => !!v }),
  ],
  // Seeded dining options (stored before this column existed) are flagged as samples once.
  migrations: [
    "ALTER TABLE dining_options ADD COLUMN IF NOT EXISTS sample BOOLEAN",
    "UPDATE dining_options SET sample = (id IN ('din-001', 'din-002', 'din-003', 'din-004', 'din-005')) WHERE sample IS NULL",
    "ALTER TABLE dining_options ALTER COLUMN sample SET DEFAULT false",
  ],
};
const REVIEWS: CollectionDef = {
  table: "reviews",
  jsonKey: "reviews",
  newestFirst: true,
  fields: [f("name"), f("rating"), f("text"), f("city"), f("active")],
};
/**
 * 14 December 2026: the hotel replaced the card of its travel partner's founder (`team-founder`) with its Managing
 * Director's (`JOINED_TEAM`). Done once in both stores: only while that card is still stored, so whatever staff do
 * with the team afterwards stands.
 */
const REPLACED_TEAM_ID = "team-founder";
const JOINED_TEAM = DEFAULT_TEAM.filter(m => m.id === "team-managing-director");
/**
 * 15 December 2026: the hotel gave its General Manager's full name and new number (his card in `DEFAULT_TEAM`). A
 * stored card takes them once, field by field, only while it still holds the old value, so whatever staff set stands.
 */
const UPDATED_GM = DEFAULT_TEAM.find(m => m.id === "team-gm");
const OLD_GM = { name: "Dinesh Ji", phoneDigits: "916388360881" };
const TEAM: CollectionDef = {
  table: "team_members",
  jsonKey: "teamMembers",
  content: STORED_TEAM,
  newestFirst: false,
  fields: [
    f("name"),
    f("role"),
    f("phone"),
    f("bio", "bio", { decode: v => v ?? "" }),
    f("whatsapp", "whatsapp", { decode: v => !!v }),
    f("image"),
    f("active", "active", { decode: v => !!v }),
    f("position", "sort_order", { decode: v => Number(v ?? 0) }),
  ],
  // Created with the default team in one step, only when the table does not exist yet: people staff remove later
  // never come back. (Content from config.ts, so the quoted values are known.)
  migrations: [
    `DO $$ BEGIN
      IF to_regclass('team_members') IS NULL THEN
        CREATE TABLE team_members (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          role TEXT DEFAULT '',
          phone TEXT DEFAULT '',
          image TEXT DEFAULT '',
          active BOOLEAN DEFAULT true,
          sort_order INT DEFAULT 0,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        INSERT INTO team_members (id, name, role, phone, image, active, sort_order, created_at) VALUES ${DEFAULT_TEAM.map(
          m =>
            `(${[m.id, m.name, m.role, m.phone, m.image].map(sqlText).join(", ")}, ${m.active}, ${m.position}, ${sqlText(m.createdAt)})`,
        ).join(", ")};
      END IF;
    END $$`,
    // Bios and the WhatsApp switch (added after launch): the default people get their values once.
    "ALTER TABLE team_members ADD COLUMN IF NOT EXISTS bio TEXT",
    `UPDATE team_members SET bio = CASE id ${DEFAULT_TEAM.map(m => `WHEN ${sqlText(m.id)} THEN ${sqlText(m.bio ?? "")}`).join(" ")} ELSE '' END WHERE bio IS NULL`,
    "ALTER TABLE team_members ALTER COLUMN bio SET DEFAULT ''",
    "ALTER TABLE team_members ADD COLUMN IF NOT EXISTS whatsapp BOOLEAN",
    `UPDATE team_members SET whatsapp = CASE id ${DEFAULT_TEAM.map(m => `WHEN ${sqlText(m.id)} THEN ${!!m.whatsapp}`).join(" ")} ELSE false END WHERE whatsapp IS NULL`,
    "ALTER TABLE team_members ALTER COLUMN whatsapp SET DEFAULT false",
    // The Managing Director first seeded here belongs to the travel site only. (Anyone staff add gets a new id.)
    "DELETE FROM team_members WHERE id = 'team-md'",
    // The hotel's own Managing Director takes the place of the travel partner's founder (see REPLACED_TEAM_ID).
    ...JOINED_TEAM.map(
      m =>
        `INSERT INTO team_members (id, name, role, phone, bio, whatsapp, image, active, sort_order, created_at) SELECT ${[m.id, m.name, m.role, m.phone, m.bio ?? ""].map(sqlText).join(", ")}, ${!!m.whatsapp}, ${sqlText(m.image)}, ${m.active}, ${m.position}, ${sqlText(m.createdAt)}::timestamptz WHERE EXISTS (SELECT 1 FROM team_members WHERE id = ${sqlText(REPLACED_TEAM_ID)}) ON CONFLICT (id) DO NOTHING`,
    ),
    `DELETE FROM team_members WHERE id = ${sqlText(REPLACED_TEAM_ID)}`,
    // The General Manager's full name and new number (see UPDATED_GM), each only while the old one is stored.
    ...(UPDATED_GM
      ? [
          `UPDATE team_members SET name = ${sqlText(UPDATED_GM.name)} WHERE id = ${sqlText(UPDATED_GM.id)} AND name = ${sqlText(OLD_GM.name)}`,
          `UPDATE team_members SET phone = ${sqlText(UPDATED_GM.phone)} WHERE id = ${sqlText(UPDATED_GM.id)} AND regexp_replace(phone, '[^0-9]', '', 'g') = ${sqlText(OLD_GM.phoneDigits)}`,
        ]
      : []),
  ],
};

const HALLS: CollectionDef = {
  table: "banquet_halls",
  jsonKey: "halls",
  content: STORED_HALLS,
  newestFirst: false,
  fields: [
    f("name"),
    f("slug"),
    f("location"),
    f("capacity"),
    f("area"),
    f("description"),
    f("idealFor", "ideal_for", jsonList),
    f("seating", "seating", jsonList),
    f("features", "features", jsonList),
    f("image"),
    f("sample", "sample", { decode: v => !!v }),
    f("active", "active", { decode: v => !!v }),
    f("position", "sort_order", { decode: v => Number(v ?? 0) }),
  ],
  // Created with the default halls in one step, only when the table does not exist yet: halls staff remove later
  // never come back. (Content from config.ts, so the quoted values are known.)
  migrations: [
    `DO $$ BEGIN
      IF to_regclass('banquet_halls') IS NULL THEN
        CREATE TABLE banquet_halls (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT DEFAULT '',
          location TEXT DEFAULT '',
          capacity TEXT DEFAULT '',
          area TEXT DEFAULT '',
          description TEXT DEFAULT '',
          ideal_for TEXT DEFAULT '[]',
          seating TEXT DEFAULT '[]',
          features TEXT DEFAULT '[]',
          image TEXT DEFAULT '',
          sample BOOLEAN DEFAULT false,
          active BOOLEAN DEFAULT true,
          sort_order INT DEFAULT 0,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        INSERT INTO banquet_halls (id, name, slug, location, capacity, area, description, ideal_for, seating, features, image, sample, active, sort_order, created_at) VALUES ${DEFAULT_HALLS.map(
          h =>
            `(${[h.id, h.name, h.slug, h.location, h.capacity, h.area, h.description, JSON.stringify(h.idealFor), JSON.stringify(h.seating), JSON.stringify(h.features), h.image].map(sqlText).join(", ")}, ${h.sample}, ${h.active}, ${h.position}, ${sqlText(h.createdAt)})`,
        ).join(", ")};
      END IF;
    END $$`,
  ],
};

type Item = { id: string; createdAt: string };
/** Only declared fields are stored, in both backends. */
function pick(def: CollectionDef, input: Record<string, unknown>) {
  return Object.fromEntries(def.fields.filter(x => input[x.key] !== undefined).map(x => [x.key, input[x.key]]));
}
function fromRow<T>(def: CollectionDef, r: Record<string, unknown>): T {
  const item: Record<string, unknown> = {
    id: r.id,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
  };
  for (const x of def.fields) item[x.key] = x.decode ? x.decode(r[x.column]) : r[x.column];
  return item as T;
}
const byCreated = (newestFirst: boolean) => (a: Item, b: Item) =>
  (newestFirst ? -1 : 1) * a.createdAt.localeCompare(b.createdAt);

function collection<T extends Item>(def: CollectionDef) {
  const order = `ORDER BY created_at ${def.newestFirst ? "DESC" : "ASC"}`;
  let migrated: Promise<void> | undefined;
  const column = (key: string) => def.fields.find(x => x.key === key)?.column ?? key;
  const migrations = [
    ...(def.migrations ?? []),
    ...(def.content ? contentStatements(def.content, def.table, "id", column) : []),
  ];
  const sql = () => {
    if (migrations.length)
      migrated ??= (async () => {
        for (const statement of migrations) await getSQL().query(statement);
      })().catch(error => {
        migrated = undefined;
        throw error;
      });
    return (migrated ?? Promise.resolve()).then(getSQL);
  };
  return {
    async list(): Promise<T[]> {
      if (IS_POSTGRES)
        return (await (await sql()).query(`SELECT * FROM ${def.table} ${order}`)).map((r: Record<string, unknown>) =>
          fromRow<T>(def, r),
        );
      return ([...readDB()[def.jsonKey]] as unknown as T[]).sort(byCreated(def.newestFirst));
    },
    async add(input: Omit<T, "id" | "createdAt">): Promise<T> {
      const item = {
        ...pick(def, input as Record<string, unknown>),
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      } as unknown as T;
      if (IS_POSTGRES) {
        const fields = def.fields.filter(x => (item as Record<string, unknown>)[x.key] !== undefined);
        const columns = ["id", ...fields.map(x => x.column), "created_at"];
        const values = [
          item.id,
          ...fields.map(x =>
            x.encode ? x.encode((item as Record<string, unknown>)[x.key]) : (item as Record<string, unknown>)[x.key],
          ),
          item.createdAt,
        ];
        await (
          await sql()
        ).query(
          `INSERT INTO ${def.table} (${columns.join(", ")}) VALUES (${columns.map((_, i) => "$" + (i + 1)).join(", ")})`,
          values,
        );
        return item;
      }
      const db = readDB();
      (db[def.jsonKey] as unknown as T[]).push(item);
      writeDB(db);
      return item;
    },
    async update(id: string, updates: Partial<T>): Promise<T | null> {
      const changes = pick(def, updates as Record<string, unknown>);
      if (IS_POSTGRES) {
        const fields = def.fields.filter(x => x.key in changes);
        if (!fields.length) {
          const rows = await (await sql()).query(`SELECT * FROM ${def.table} WHERE id = $1`, [id]);
          return rows[0] ? fromRow<T>(def, rows[0]) : null;
        }
        const sets = fields.map((x, i) => `${x.column} = $${i + 1}`).join(", ");
        const rows = await (
          await sql()
        ).query(`UPDATE ${def.table} SET ${sets} WHERE id = $${fields.length + 1} RETURNING *`, [
          ...fields.map(x => (x.encode ? x.encode(changes[x.key]) : changes[x.key])),
          id,
        ]);
        return rows[0] ? fromRow<T>(def, rows[0]) : null;
      }
      const db = readDB();
      const list = db[def.jsonKey] as unknown as T[];
      const item = list.find(i => i.id === id);
      if (!item) return null;
      Object.assign(item, changes);
      writeDB(db);
      return item;
    },
    async remove(id: string): Promise<boolean> {
      if (IS_POSTGRES)
        return (await (await sql()).query(`DELETE FROM ${def.table} WHERE id = $1 RETURNING id`, [id])).length > 0;
      const db = readDB();
      const list = db[def.jsonKey] as unknown as T[];
      const index = list.findIndex(i => i.id === id);
      if (index === -1) return false;
      list.splice(index, 1);
      writeDB(db);
      return true;
    },
  };
}

const enquiries = collection<Enquiry>(ENQUIRIES);
const offers = collection<Offer>(OFFERS);
const banquet = collection<BanquetPackage>(BANQUET);
const dining = collection<DiningOption>(DINING);
const reviews = collection<Review>(REVIEWS);
const team = collection<TeamMember>(TEAM);
const halls = collection<Hall>(HALLS);

/** Older enquiries; `deleted: true` lists the ones in Deleted instead. */
export const getEnquiries = async ({ deleted = false } = {}) =>
  (await enquiries.list()).filter(e => !!e.deletedAt === deleted);
export const addEnquiry = (e: Omit<Enquiry, "id" | "createdAt" | "status">) => enquiries.add({ ...e, status: "new" });
/** Changes an enquiry's status; null when it doesn't exist or is in Deleted. */
export async function updateEnquiryStatus(id: string, status: Enquiry["status"]) {
  const current = (await enquiries.list()).find(e => e.id === id && !e.deletedAt);
  return current ? enquiries.update(id, { status }) : null;
}
/** Moves an enquiry to Deleted, from where it can be restored for 30 days. */
export async function deleteEnquiry(id: string) {
  const current = (await enquiries.list()).find(e => e.id === id && !e.deletedAt);
  return !!current && !!(await enquiries.update(id, { deletedAt: new Date().toISOString() }));
}
export async function restoreEnquiry(id: string) {
  const current = (await enquiries.list()).find(e => e.id === id && e.deletedAt);
  return !!current && !!(await enquiries.update(id, { deletedAt: null } as unknown as Partial<Enquiry>));
}
/** Erase an enquiry that is already in Deleted (e.g. when a guest asks for their data to be erased). */
export async function eraseEnquiry(id: string) {
  const current = (await enquiries.list()).find(e => e.id === id && e.deletedAt);
  return !!current && enquiries.remove(id);
}
/** Thrown when another offer already uses the code: guests could not tell which offer they were given. */
export class OfferCodeTakenError extends ConflictError {
  constructor(code: string, title: string) {
    super(`The code “${code}” is already used by the offer “${title}”. Choose a different code.`);
    this.name = "OfferCodeTakenError";
  }
}
/** Codes are saved in capitals, as guests see them and as the booking form sends them. */
const offerCode = (value: unknown) => (typeof value === "string" ? value.trim().toUpperCase() : "");
async function withFreeCode<T extends Partial<Offer>>(changes: T, id?: string): Promise<T> {
  if (changes.code === undefined) return changes;
  const code = offerCode(changes.code);
  const clash = code && (await offers.list()).find(o => o.id !== id && offerCode(o.code) === code);
  if (clash) throw new OfferCodeTakenError(code, clash.title);
  return { ...changes, code };
}
export const getOffers = offers.list,
  addOffer = async (offer: Omit<Offer, "id" | "createdAt">) => offers.add(await withFreeCode(offer)),
  updateOffer = async (id: string, updates: Partial<Offer>) => offers.update(id, await withFreeCode(updates, id)),
  deleteOffer = offers.remove;
export const getBanquetPackages = banquet.list,
  addBanquetPackage = banquet.add,
  updateBanquetPackage = banquet.update,
  deleteBanquetPackage = banquet.remove;
export const getDiningOptions = dining.list,
  addDiningOption = dining.add,
  updateDiningOption = dining.update,
  deleteDiningOption = dining.remove;
export const getReviews = reviews.list,
  addReview = reviews.add,
  updateReview = reviews.update,
  deleteReview = reviews.remove;
/** The team in the order staff set (position), then by when each was added. */
export const getTeamMembers = async () =>
    (await team.list()).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt)),
  addTeamMember = team.add,
  updateTeamMember = team.update,
  deleteTeamMember = team.remove;

/** Thrown when another hall already uses the address: two halls cannot share a page. */
export class HallSlugTakenError extends ConflictError {
  constructor(slug: string, name: string, message?: string) {
    super(message ?? `The address “/banquet/halls/${slug}” is already used by “${name}”. Choose a different one.`);
    this.name = "HallSlugTakenError";
  }
}
/**
 * A hall's address is made from its name when blank on adding; a blank one when editing keeps the current address.
 * Another hall already using it is a conflict.
 */
async function withFreeSlug<T extends Partial<Hall>>(changes: T, id?: string): Promise<T> {
  const all = await halls.list();
  // Two halls with one name would share a radio value in the request form and be matched by the first.
  const key = (n: string) => n.trim().replace(/\s+/g, " ").toLowerCase();
  const name = changes.name === undefined ? "" : key(changes.name);
  const sameName = name ? all.find(h => h.id !== id && key(h.name) === name) : undefined;
  if (sameName) {
    throw new HallSlugTakenError(
      "",
      "",
      `Another hall is already called “${changes.name!.trim()}”. Choose a different name.`,
    );
  }
  if (changes.slug === undefined) return changes;
  const slug = changes.slug.trim() || (id ? (all.find(h => h.id === id)?.slug ?? "") : slugify(changes.name ?? ""));
  // Editing a hall that no longer exists changes nothing; otherwise every stored hall keeps a non-empty address.
  if (!slug && id) return { ...changes, slug: undefined };
  if (!slug) throw new HallSlugTakenError("", "", "Give this hall a web address that contains letters or numbers.");
  const clash = all.find(h => h.id !== id && h.slug === slug);
  if (clash) throw new HallSlugTakenError(slug, clash.name);
  return { ...changes, slug };
}
/** The halls in the order staff set (position), then by when each was added. */
export const getHalls = async () =>
    (await halls.list()).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt)),
  addHall = async (hall: Omit<Hall, "id" | "createdAt">) => halls.add(await withFreeSlug(hall)),
  updateHall = async (id: string, updates: Partial<Hall>) => halls.update(id, await withFreeSlug(updates, id)),
  deleteHall = halls.remove,
  /** An active hall by its address, for its public page. */
  getHallBySlug = async (slug: string) => (await getHalls()).find(h => h.active && h.slug === slug) ?? null;

// ============================================================
// Rooms: addressed by a stable id, never by list position or name.
// Postgres uses the serial `idx` key; JSON rooms get an id from their name on first read.
// Guests reach a room at /rooms/<slug>. Renaming a room keeps its slug. When staff change the slug, the old one is
// kept in previousSlugs so existing links redirect to the new address.
// ============================================================
const ROOM_FACTS = ["size", "bed", "occupancy", "bathroom", "location", "view"] as const;
const ROOM_FIELDS = [
  "slug",
  "name",
  "tagline",
  "text",
  "image",
  "photos",
  "rate",
  "doubleRate",
  "sampleRate",
  "sample",
  "hidden",
  ...ROOM_FACTS,
  "inRoom",
  "services",
] as const;
type RoomInput = Omit<Room, "id" | "previousSlugs">;
/** Postgres column per room field where the names differ. Lists are stored as JSON text. */
const ROOM_COLUMNS: Record<string, string> = {
  inRoom: "in_room",
  previousSlugs: "previous_slugs",
  view: "room_view",
  sampleRate: "sample_rate",
  doubleRate: "double_rate",
};
const ROOM_LISTS = new Set(["inRoom", "services", "previousSlugs", "photos"]);
const roomColumn = (key: string) => ROOM_COLUMNS[key] ?? key;
const encodeRoomValue = (key: string, value: unknown) => (ROOM_LISTS.has(key) ? JSON.stringify(value ?? []) : value);

/** Thrown when a room's web address is already used by another room. */
export class RoomAddressTakenError extends ConflictError {
  constructor(slug: string) {
    super(`The web address “${slug}” is already used by another room type. Choose a different one.`);
    this.name = "RoomAddressTakenError";
  }
}

const pickRoom = (input: Partial<Room>) =>
  Object.fromEntries(ROOM_FIELDS.filter(k => input[k] !== undefined).map(k => [k, input[k]])) as Partial<RoomInput>;
/** `base`, or `base-2`, `base-3` … whichever is not taken yet. */
function freeSlug(base: string, taken: Set<string>) {
  const root = base || "room";
  let candidate = root;
  for (let n = 2; taken.has(candidate); n++) candidate = root + "-" + n;
  return candidate;
}
/** Old addresses after moving from `from` to `to`: `from` is added, `to` is live again, so it is no longer old. */
const movedSlugs = (previous: string[], from: string, to: string) =>
  [...new Set([...previous, from])].filter(s => s && s !== to).slice(-20);
const parseList = (value: unknown): string[] => {
  try {
    const list = JSON.parse(String(value ?? "[]"));
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
};

/**
 * Rooms saved before facts, inclusions and slugs were part of the record. Inclusions come from the built-in room
 * with the same name (they used to be looked up by name). Sample rooms used to show a photo chosen by name instead
 * of their stored image, so that photo becomes the stored image and guests keep seeing the same picture.
 */
const LEGACY_SAMPLE_PHOTOS: Record<string, string> = {
  "Family Room": "/images/image-40.jpeg",
  Suite: "/images/image-17.jpeg",
  "Superior Room": "/images/image-52.jpeg",
  "Premium Room": "/images/image-52.jpeg",
};
/**
 * The sample rooms and rates the site was first seeded with. Rows stored before sample_rate existed still showing one
 * of these are marked as sample rates. Fixed here because the built-in rooms now carry the hotel's real rates.
 */
const SEEDED_SAMPLE_RATES: [name: string, rate: string][] = [
  ["Deluxe Room", "₹3,000/night"],
  ["Premium Room", "₹4,500/night"],
  ["Suite", "₹8,000/night"],
  ["Family Room", "₹5,500/night"],
];
function legacyRoomUpgrade(room: { name: string; sample?: boolean }) {
  // By name, or by the address a renamed built-in room had under its old name (a stored "Superior Room" is the
  // built-in Premium Room, whose previous address is superior-room).
  const builtIn = SITE_CONFIG.rooms.find(r => r.name === room.name || r.previousSlugs?.includes(slugify(room.name)));
  return {
    inRoom: builtIn?.inRoom ?? [],
    services: builtIn?.services ?? [],
    ...(room.sample ? { image: LEGACY_SAMPLE_PHOTOS[room.name] ?? "/images/image-49.jpeg" } : {}),
  };
}

function normalizeRooms(data: DB): DB {
  const ids = new Set<string>(),
    slugs = new Set<string>();
  for (const room of data.config.rooms) {
    room.id = room.id && !ids.has(room.id) ? room.id : freeSlug(slugify(room.name), ids);
    ids.add(room.id);
    if (room.inRoom === undefined) Object.assign(room, legacyRoomUpgrade(room));
    room.services ??= [];
    room.doubleRate ??= "";
    room.tagline ??= "";
    room.photos ??= [];
    for (const key of ROOM_FACTS) room[key] ??= "";
    room.slug = room.slug && !slugs.has(room.slug) ? room.slug : freeSlug(slugify(room.name), slugs);
    slugs.add(room.slug);
  }
  updateContent(data.config.rooms as unknown as Values[], STORED_ROOMS, room => room.name);
  return data;
}

const roomRow = (r: Record<string, unknown>): Room =>
  ({
    id: String(r.idx),
    slug: r.slug ?? "",
    previousSlugs: parseList(r.previous_slugs),
    name: r.name,
    tagline: r.tagline ?? "",
    text: r.text,
    image: r.image,
    photos: parseList(r.photos),
    rate: r.rate,
    doubleRate: r.double_rate ?? "",
    sampleRate: !!r.sample_rate,
    sample: !!r.sample,
    hidden: !!r.hidden,
    ...Object.fromEntries(ROOM_FACTS.map(k => [k, r[roomColumn(k)] ?? ""])),
    inRoom: parseList(r.in_room),
    services: parseList(r.services),
  }) as Room;
const pgRoomKey = (id: string) => (/^\d+$/.test(id) ? Number(id) : null);
const isUniqueViolation = (error: unknown) => (error as { code?: string })?.code === "23505";

let roomSetup: Promise<void> | undefined;
/** Add the newer room columns, give older rows a slug and their inclusions once, then enforce unique slugs. */
async function prepareRooms() {
  if (!IS_POSTGRES) return;
  roomSetup ??= (async () => {
    const sql = getSQL();
    // in_room has no default, so rows saved before this change are recognisable (NULL) and upgraded once.
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS in_room TEXT");
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS slug TEXT");
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS previous_slugs TEXT DEFAULT '[]'");
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS services TEXT DEFAULT '[]'");
    // Rooms stored before sample_rate existed get it once: a room still showing its seeded name and rate is a sample.
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS sample_rate BOOLEAN");
    await sql.query(
      `UPDATE rooms SET sample_rate = ((name, rate) IN (${SEEDED_SAMPLE_RATES.map((_, i) => `($${2 * i + 1}, $${2 * i + 2})`).join(", ")})) WHERE sample_rate IS NULL`,
      SEEDED_SAMPLE_RATES.flat(),
    );
    await sql.query("ALTER TABLE rooms ALTER COLUMN sample_rate SET DEFAULT false");
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS double_rate TEXT DEFAULT ''");
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS tagline TEXT DEFAULT ''");
    await sql.query("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS photos TEXT DEFAULT '[]'");
    for (const key of ROOM_FACTS)
      await sql.query(`ALTER TABLE rooms ADD COLUMN IF NOT EXISTS ${roomColumn(key)} TEXT DEFAULT ''`);
    const rows: Record<string, unknown>[] = await sql.query("SELECT * FROM rooms ORDER BY idx");
    const taken = new Set(rows.map(r => String(r.slug ?? "")).filter(Boolean));
    for (const r of rows) {
      const changes: Record<string, unknown> = {};
      if (!r.slug) taken.add((changes.slug = freeSlug(slugify(String(r.name)), taken)));
      if (r.in_room == null) {
        const upgrade = legacyRoomUpgrade({ name: String(r.name), sample: !!r.sample });
        changes.in_room = JSON.stringify(upgrade.inRoom);
        changes.services = JSON.stringify(upgrade.services);
        if (upgrade.image) changes.image = upgrade.image;
      }
      const columns = Object.keys(changes);
      if (columns.length)
        await sql.query(
          `UPDATE rooms SET ${columns.map((c, i) => `${c} = $${i + 1}`).join(", ")} WHERE idx = $${columns.length + 1}`,
          [...Object.values(changes), r.idx],
        );
    }
    // Rooms first stored take today's content once, field by field (see STORED_ROOMS).
    for (const statement of contentStatements(STORED_ROOMS, "rooms", "name", roomColumn)) await sql.query(statement);
    await sql.query("CREATE UNIQUE INDEX IF NOT EXISTS rooms_slug_key ON rooms (slug)");
  })().catch(error => {
    roomSetup = undefined;
    throw error;
  });
  await roomSetup;
}

export async function getRooms(): Promise<Room[]> {
  if (IS_POSTGRES) {
    await prepareRooms();
    return (await getSQL().query("SELECT * FROM rooms ORDER BY idx")).map(roomRow);
  }
  return readDB().config.rooms;
}
/** A new room gets the slug it was given, or one made from its name. A slug already in use is refused. */
export async function addRoom(input: Omit<RoomInput, "slug"> & { slug?: string }): Promise<Room> {
  const room = {
    tagline: "",
    photos: [],
    inRoom: [],
    services: [],
    ...Object.fromEntries(ROOM_FACTS.map(k => [k, ""])),
    ...pickRoom(input),
  } as RoomInput;
  if (IS_POSTGRES) {
    await prepareRooms();
    const sql = getSQL();
    const taken = new Set<string>((await sql.query("SELECT slug FROM rooms")).map(r => r.slug as string));
    if (room.slug && taken.has(room.slug)) throw new RoomAddressTakenError(room.slug);
    room.slug ||= freeSlug(slugify(room.name), taken);
    const keys = Object.keys(room);
    try {
      const rows = await sql.query(
        `INSERT INTO rooms (${keys.map(roomColumn).join(", ")}) VALUES (${keys.map((_, i) => "$" + (i + 1)).join(", ")}) RETURNING *`,
        keys.map(k => encodeRoomValue(k, room[k as keyof RoomInput])),
      );
      return roomRow(rows[0]);
    } catch (error) {
      if (isUniqueViolation(error)) throw new RoomAddressTakenError(room.slug);
      throw error;
    }
  }
  const db = readDB();
  if (room.slug && db.config.rooms.some(r => r.slug === room.slug)) throw new RoomAddressTakenError(room.slug);
  // Never reuse an id older requests point at (a deleted room's, or one a request still names), so a new room with
  // an old name does not take over that room's past requests.
  const usedIds = new Set([
    ...db.config.rooms.map(r => r.id ?? ""),
    ...(db.retiredRoomIds ?? []),
    ...db.bookings.map(b => b.roomId ?? ""),
  ]);
  const created = { ...room, id: freeSlug(slugify(room.name), usedIds), slug: room.slug || "" } as Room;
  db.config.rooms.push(created);
  normalizeRooms(db);
  writeDB(db);
  return created;
}
/** An empty slug keeps the current one. A changed slug keeps the old one as a redirect. */
export async function updateRoom(id: string, updates: Partial<Room>): Promise<Room | null> {
  const changes: Partial<Room> = pickRoom(updates);
  if (!changes.slug) delete changes.slug;
  if (IS_POSTGRES) {
    const key = pgRoomKey(id);
    if (key === null) return null;
    await prepareRooms();
    const sql = getSQL();
    const current = (await sql.query("SELECT * FROM rooms WHERE idx = $1", [key]))[0];
    if (!current) return null;
    if (changes.slug && changes.slug !== current.slug) {
      if ((await sql.query("SELECT idx FROM rooms WHERE slug = $1 AND idx <> $2", [changes.slug, key])).length)
        throw new RoomAddressTakenError(changes.slug);
      changes.previousSlugs = movedSlugs(parseList(current.previous_slugs), current.slug, changes.slug);
    }
    const keys = Object.keys(changes);
    if (!keys.length) return roomRow(current);
    try {
      const rows = await sql.query(
        `UPDATE rooms SET ${keys.map((k, i) => `${roomColumn(k)} = $${i + 1}`).join(", ")} WHERE idx = $${keys.length + 1} RETURNING *`,
        [...keys.map(k => encodeRoomValue(k, changes[k as keyof Room])), key],
      );
      return rows[0] ? roomRow(rows[0]) : null;
    } catch (error) {
      if (isUniqueViolation(error)) throw new RoomAddressTakenError(changes.slug ?? "");
      throw error;
    }
  }
  const db = readDB();
  const room = db.config.rooms.find(r => r.id === id);
  if (!room) return null;
  if (changes.slug && changes.slug !== room.slug) {
    if (db.config.rooms.some(r => r !== room && r.slug === changes.slug)) throw new RoomAddressTakenError(changes.slug);
    changes.previousSlugs = movedSlugs(room.previousSlugs ?? [], room.slug, changes.slug);
  }
  Object.assign(room, changes);
  writeDB(db);
  return room;
}
export async function deleteRoom(id: string): Promise<boolean> {
  if (IS_POSTGRES) {
    const key = pgRoomKey(id);
    if (key === null) return false;
    await prepareRooms();
    return (await getSQL().query("DELETE FROM rooms WHERE idx = $1 RETURNING idx", [key])).length > 0;
  }
  const db = readDB();
  const index = db.config.rooms.findIndex(r => r.id === id);
  if (index === -1) return false;
  db.config.rooms.splice(index, 1);
  db.retiredRoomIds = [...new Set([...(db.retiredRoomIds ?? []), id])];
  writeDB(db);
  return true;
}

// ============================================================
// Bookings and the notification outbox (written in one transaction / one file write)
// ============================================================
type NewBooking = Omit<Booking, "id" | "createdAt" | "paymentId" | "paymentStatus" | "bookingStatus" | "source">;
/** Staff-added bookings choose their status, are marked as staff and queue no guest notification. */
export interface NewBookingOptions {
  status?: "pending" | "confirmed";
  source?: "staff";
  notify?: boolean;
}
function mapBookingRow(r: Record<string, unknown>): Booking {
  return withCouponFields({
    id: r.id,
    name: r.name,
    mobile: r.mobile,
    email: r.email,
    city: r.city,
    country: r.country,
    gender: r.gender,
    roomType: r.room_type,
    roomId: r.room_id ? String(r.room_id) : undefined,
    source: r.source === "staff" ? "staff" : undefined,
    checkin: r.checkin,
    checkout: r.checkout,
    guests: r.guests,
    amount: r.amount,
    paymentStatus: r.payment_status,
    bookingStatus: r.booking_status,
    paymentId: r.payment_id,
    roomsRequested: Number(r.rooms_requested ?? 1),
    specialRequests: String(r.special_requests ?? ""),
    // NULL only on requests saved before these columns existed; newer requests always store a value.
    couponCode: r.coupon_code == null ? undefined : String(r.coupon_code),
    couponOffer: r.coupon_offer == null ? undefined : String(r.coupon_offer),
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
    ...(r.deleted_at ? { deletedAt: isoString(r.deleted_at) } : {}),
  } as Booking);
}
/**
 * Requests saved before offer codes had their own fields carry the code in the note as "Coupon CODE (Offer) · note".
 * Only those (no coupon field at all) are read this way, so a guest typing that text today cannot fake a code.
 */
const LEGACY_COUPON = /^Coupon (\S{1,30}) \((.{1,100}?)\)(?: · ([\s\S]*))?$/;
function withCouponFields(b: Booking): Booking {
  if (b.couponCode !== undefined || !b.specialRequests) return b;
  const match = LEGACY_COUPON.exec(b.specialRequests);
  return match ? { ...b, couponCode: match[1], couponOffer: match[2], specialRequests: match[3] ?? "" } : b;
}
let bookingSetup: Promise<void> | undefined;
async function prepareBookingExtensions() {
  if (!IS_POSTGRES) return;
  bookingSetup ??= (async () => {
    const sql = getSQL();
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS rooms_requested INT DEFAULT 1`;
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS special_requests TEXT DEFAULT ''`;
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS room_id TEXT DEFAULT ''`;
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS source TEXT DEFAULT ''`;
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS coupon_code TEXT`;
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS coupon_offer TEXT`;
    await sql`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`;
    await sql`CREATE TABLE IF NOT EXISTS notification_outbox (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', attempts INT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW())`;
    await sql`ALTER TABLE notification_outbox ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMPTZ`;
  })().catch(error => {
    bookingSetup = undefined;
    throw error;
  });
  await bookingSetup;
}
// Kept separate from the bookings DDL: sign-in needs this table before /api/seed has created any other table.
let adminStateSetup: Promise<void> | undefined;
async function prepareAdminState() {
  if (!IS_POSTGRES) return;
  adminStateSetup ??= (async () => {
    const sql = getSQL();
    await sql`CREATE TABLE IF NOT EXISTS admin_state (key TEXT PRIMARY KEY, value TEXT NOT NULL)`;
  })().catch(error => {
    adminStateSetup = undefined;
    throw error;
  });
  await adminStateSetup;
}
/**
 * Apply every additive schema change now instead of on first use. Run once before launch (via /api/seed), so a
 * production role that cannot ALTER tables fails during setup rather than on a guest's request.
 */
export async function prepareStorage() {
  if (!IS_POSTGRES) return;
  await prepareBookingExtensions();
  await prepareAdminState();
  await prepareRooms();
  await prepareSettings();
  await prepareAudit();
  for (const def of [ENQUIRIES, OFFERS, BANQUET, DINING, REVIEWS, TEAM, HALLS])
    for (const statement of def.migrations ?? []) await getSQL().query(statement);
}

/**
 * Guest self-service lookup. Needs the email given with the request plus either the full reference or
 * the 8+ character short reference shown on the receipt.
 */
export async function getBookingByIdAndEmail(reference: string, email: string): Promise<Booking | null> {
  const ref = reference.trim().toLowerCase(),
    wanted = email.trim().toLowerCase();
  // References are UUIDs. Anything else cannot match, which also keeps LIKE wildcards out of the query.
  if (!/^[0-9a-f-]{8,36}$/.test(ref) || !wanted) return null;
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows =
      await sql`SELECT * FROM bookings WHERE id LIKE ${ref + "%"} AND LOWER(TRIM(email)) = ${wanted} AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1`;
    return rows[0] ? mapBookingRow(rows[0]) : null;
  }
  return (
    (await getBookings()).find(
      b => b.id.toLowerCase().startsWith(ref) && !!b.email && b.email.trim().toLowerCase() === wanted,
    ) ?? null
  );
}
/** A request that is not in Deleted, or null. */
export async function getBooking(id: string): Promise<Booking | null> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows = await sql`SELECT * FROM bookings WHERE id = ${id} AND deleted_at IS NULL`;
    return rows[0] ? mapBookingRow(rows[0]) : null;
  }
  return readDB().bookings.find(b => b.id === id && !b.deletedAt) ?? null;
}

/**
 * Delete requests (bookings with their notification events, and enquiries) sent before `before` whose requested
 * dates are also before it. Used by the retention job so the privacy notice's deletion promise holds.
 */
export async function purgeRequestsBefore(before: Date): Promise<number> {
  const sentBefore = before.toISOString(),
    datesBefore = sentBefore.slice(0, 10);
  const expired = (r: { createdAt: string; checkin?: string; checkout?: string }) =>
    r.createdAt < sentBefore && (r.checkin || "") < datesBefore && (r.checkout || "") < datesBefore;
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const [bookings, enquiries] = await sql.transaction([
      sql`WITH gone AS (DELETE FROM bookings WHERE created_at < ${sentBefore} AND COALESCE(checkin, '') < ${datesBefore} AND COALESCE(checkout, '') < ${datesBefore} RETURNING id), events AS (DELETE FROM notification_outbox WHERE booking_id IN (SELECT id FROM gone)) SELECT COUNT(*)::int AS n FROM gone`,
      sql`WITH gone AS (DELETE FROM enquiries WHERE created_at < ${sentBefore} AND COALESCE(checkin, '') < ${datesBefore} AND COALESCE(checkout, '') < ${datesBefore} RETURNING id) SELECT COUNT(*)::int AS n FROM gone`,
    ]);
    return Number(bookings[0]?.n ?? 0) + Number(enquiries[0]?.n ?? 0);
  }
  const db = readDB();
  const gone = new Set(db.bookings.filter(expired).map(b => b.id));
  const enquiryCount = db.enquiries.length;
  db.enquiries = db.enquiries.filter(e => !expired(e));
  const removed = gone.size + enquiryCount - db.enquiries.length;
  if (!removed) return 0;
  db.bookings = db.bookings.filter(b => !gone.has(b.id));
  db.notificationJobs = db.notificationJobs!.filter(j => !gone.has(j.bookingId));
  writeDB(db);
  return removed;
}
/** Statuses that still need staff: always loaded with the recent requests, however old the request is. */
const OPEN_STATUSES = ["pending", "confirmed", "checked-in"];
export interface BookingQuery {
  /** Recent and open requests: sent on or after this day, with dates on or after it, or still open. */
  since?: string;
  /** One page of older requests: sent before this moment (ISO), newest first, at most `limit`. */
  before?: string;
  /** With `before`: the last request of the previous page, so requests sent in the same millisecond aren't skipped. */
  beforeId?: string;
  limit?: number;
  /** Requests whose stay or event touches these days (YYYY-MM-DD, inclusive), for a calendar month. */
  staysFrom?: string;
  staysTo?: string;
  /** The requests in Deleted instead (most recently deleted first). */
  deleted?: boolean;
}
/** Requests newest first. Without options: every request not in Deleted. */
export async function getBookings({
  since,
  before,
  beforeId = "",
  limit = 200,
  staysFrom,
  staysTo,
  deleted = false,
}: BookingQuery = {}): Promise<Booking[]> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows = deleted
      ? await sql`SELECT * FROM bookings WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC`
      : since
        ? await sql`SELECT * FROM bookings WHERE deleted_at IS NULL AND (created_at >= ${since + "T00:00:00Z"} OR checkin >= ${since} OR checkout >= ${since} OR booking_status = ANY(${OPEN_STATUSES})) ORDER BY created_at DESC`
        : before
          ? await sql`SELECT * FROM bookings WHERE deleted_at IS NULL AND (created_at < ${before} OR (created_at = ${before} AND id < ${beforeId})) ORDER BY created_at DESC, id DESC LIMIT ${limit}`
          : staysFrom && staysTo
            ? await sql`SELECT * FROM bookings WHERE deleted_at IS NULL AND checkin <> '' AND checkin <= ${staysTo} AND COALESCE(NULLIF(checkout, ''), checkin) >= ${staysFrom} ORDER BY created_at DESC`
            : await sql`SELECT * FROM bookings WHERE deleted_at IS NULL ORDER BY created_at DESC`;
    return rows.map(mapBookingRow);
  }
  const all = readDB().bookings;
  if (deleted) return all.filter(b => b.deletedAt).sort((a, b) => b.deletedAt!.localeCompare(a.deletedAt!));
  const live = all
    .filter(b => !b.deletedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  if (since)
    return live.filter(
      b =>
        b.createdAt >= since ||
        (b.checkin || "") >= since ||
        (b.checkout || "") >= since ||
        OPEN_STATUSES.includes(b.bookingStatus),
    );
  if (before)
    return live
      .filter(b => b.createdAt < before || (b.createdAt === before && !!beforeId && b.id < beforeId))
      .slice(0, limit);
  if (staysFrom && staysTo)
    return live.filter(b => !!b.checkin && b.checkin <= staysTo && (b.checkout || b.checkin) >= staysFrom);
  return live;
}
export async function addBooking(b: NewBooking, options: NewBookingOptions = {}): Promise<Booking> {
  const { status = "pending", source, notify = true } = options;
  const id = crypto.randomUUID(),
    now = new Date().toISOString();
  const booking: Booking = {
    ...b,
    id,
    createdAt: now,
    paymentId: "",
    paymentStatus: "pending",
    bookingStatus: status,
    ...(source ? { source } : {}),
  };
  if (IS_POSTGRES) {
    const sql = getSQL();
    await prepareBookingExtensions();
    const insert = sql`INSERT INTO bookings (
        id, name, mobile, email, city, country, gender, room_type, checkin, checkout, guests, amount,
        payment_status, booking_status, payment_id, created_at, rooms_requested, special_requests, room_id, source, coupon_code, coupon_offer) VALUES (${id}, ${b.name}, ${b.mobile}, ${b.email}, ${b.city}, ${b.country}, ${b.gender}, ${b.roomType}, ${b.checkin}, ${b.checkout}, ${b.guests}, ${b.amount}, 'pending', ${status}, '', ${now}, ${b.roomsRequested ?? 1}, ${b.specialRequests ?? ""}, ${b.roomId ?? ""}, ${source ?? ""}, ${b.couponCode ?? ""}, ${b.couponOffer ?? ""})`;
    // A website request and its notification event are saved together; a staff booking has no event.
    if (notify)
      await sql.transaction([
        insert,
        sql`INSERT INTO notification_outbox (id, booking_id, status, attempts, created_at) VALUES (${id}, ${id}, 'pending', 0, ${now})`,
      ]);
    else await sql.transaction([insert]);
    return booking;
  }
  const db = readDB();
  db.bookings.push(booking);
  if (notify) db.notificationJobs!.push({ id, bookingId: id, status: "pending", attempts: 0, createdAt: now });
  writeDB(db);
  return booking;
}
/** Staff can only change a request's status. Payment fields are not used: no payments are taken. */
export async function updateBooking(id: string, updates: Pick<Booking, "bookingStatus">): Promise<Booking | null> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows =
      await sql`UPDATE bookings SET booking_status = ${updates.bookingStatus} WHERE id = ${id} AND deleted_at IS NULL RETURNING *`;
    return rows[0] ? mapBookingRow(rows[0]) : null;
  }
  const db = readDB();
  const booking = db.bookings.find(x => x.id === id && !x.deletedAt);
  if (!booking) return null;
  booking.bookingStatus = updates.bookingStatus;
  writeDB(db);
  return booking;
}
/**
 * Moves a request to Deleted. It disappears from the dashboard and tracking, its queued notification waits unsent,
 * and it can be restored for 30 days before the retention job erases it.
 */
export async function deleteBooking(id: string): Promise<boolean> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows = await sql`UPDATE bookings SET deleted_at = NOW() WHERE id = ${id} AND deleted_at IS NULL RETURNING id`;
    return rows.length > 0;
  }
  const db = readDB();
  const booking = db.bookings.find(x => x.id === id && !x.deletedAt);
  if (!booking) return false;
  booking.deletedAt = new Date().toISOString();
  writeDB(db);
  return true;
}
/** Whether a request is in Deleted (restorable), as opposed to erased or never stored. */
export async function isBookingInDeleted(id: string): Promise<boolean> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    return (await sql`SELECT id FROM bookings WHERE id = ${id} AND deleted_at IS NOT NULL`).length > 0;
  }
  return readDB().bookings.some(b => b.id === id && !!b.deletedAt);
}
/** Brings a request back from Deleted. */
export async function restoreBooking(id: string): Promise<boolean> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows =
      await sql`UPDATE bookings SET deleted_at = NULL WHERE id = ${id} AND deleted_at IS NOT NULL RETURNING id`;
    return rows.length > 0;
  }
  const db = readDB();
  const booking = db.bookings.find(x => x.id === id && x.deletedAt);
  if (!booking) return false;
  delete booking.deletedAt;
  writeDB(db);
  return true;
}
/** Erases a request that is already in Deleted, with its notification event (e.g. a guest's erasure request). */
export async function eraseBooking(id: string): Promise<boolean> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows =
      await sql`WITH gone AS (DELETE FROM bookings WHERE id = ${id} AND deleted_at IS NOT NULL RETURNING id), events AS (DELETE FROM notification_outbox WHERE booking_id IN (SELECT id FROM gone)) SELECT COUNT(*)::int AS n FROM gone`;
    return Number(rows[0]?.n ?? 0) > 0;
  }
  const db = readDB();
  if (!db.bookings.some(x => x.id === id && x.deletedAt)) return false;
  db.bookings = db.bookings.filter(x => x.id !== id);
  db.notificationJobs = db.notificationJobs!.filter(j => j.bookingId !== id);
  writeDB(db);
  return true;
}
/** Erase everything that went into Deleted before `before` (the retention job passes 30 days ago). */
export async function purgeDeletedBefore(before: Date): Promise<number> {
  const cutoff = before.toISOString();
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    for (const statement of ENQUIRIES.migrations ?? []) await getSQL().query(statement);
    const sql = getSQL();
    const [bookings, enquiryRows] = await sql.transaction([
      sql`WITH gone AS (DELETE FROM bookings WHERE deleted_at < ${cutoff} RETURNING id), events AS (DELETE FROM notification_outbox WHERE booking_id IN (SELECT id FROM gone)) SELECT COUNT(*)::int AS n FROM gone`,
      sql`WITH gone AS (DELETE FROM enquiries WHERE deleted_at IS NOT NULL AND deleted_at < ${cutoff} RETURNING id) SELECT COUNT(*)::int AS n FROM gone`,
    ]);
    return Number(bookings[0]?.n ?? 0) + Number(enquiryRows[0]?.n ?? 0);
  }
  const db = readDB();
  const expired = (r: { deletedAt?: string | null }) => !!r.deletedAt && r.deletedAt < cutoff;
  const gone = new Set(db.bookings.filter(expired).map(b => b.id));
  const enquiryCount = db.enquiries.length;
  db.enquiries = db.enquiries.filter(e => !expired(e));
  const removed = gone.size + enquiryCount - db.enquiries.length;
  if (!removed) return 0;
  db.bookings = db.bookings.filter(b => !gone.has(b.id));
  db.notificationJobs = db.notificationJobs!.filter(j => !gone.has(j.bookingId));
  writeDB(db);
  return removed;
}

export async function getNotificationJobs(): Promise<NotificationJob[]> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows = await sql`SELECT * FROM notification_outbox ORDER BY created_at ASC`;
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      bookingId: String(r.booking_id),
      status: r.status as NotificationJob["status"],
      attempts: Number(r.attempts),
      createdAt: isoString(r.created_at),
      lastAttemptAt: r.last_attempt_at ? isoString(r.last_attempt_at) : undefined,
    }));
  }
  return readDB().notificationJobs!;
}
const isoString = (value: unknown) => (value instanceof Date ? value.toISOString() : String(value));
/** After this many failed deliveries an event is marked "failed", so it stops taking retry slots from newer ones. */
export const MAX_NOTIFICATION_ATTEMPTS = 8;
/**
 * An event picked up in the last 5 minutes is never picked up again, even by a forced retry. A delivery run sends at
 * most 10 events with a 4-second timeout each, so this comfortably covers a run still in progress, which makes it
 * unlikely that overlapping runs send an event twice. Delivery is still at least once: receivers deduplicate.
 */
export const NOTIFICATION_CLAIM_GUARD_MINUTES = 5;
/**
 * Minutes to wait after an attempt before trying an event again: 5, 10, 20 … capped at 6 hours, so an outage at the
 * receiver uses up the 8 attempts over about 10 hours instead of in a few clicks. Never less than the claim guard.
 */
export const notificationRetryDelayMinutes = (attempts: number) =>
  Math.max(NOTIFICATION_CLAIM_GUARD_MINUTES, Math.min(5 * 2 ** (attempts - 1), 360));

/**
 * Pick up to `limit` pending events that are due (least-attempted first, then oldest) and stamp them as being
 * attempted now, in one step, so an overlapping retry run skips them. `force` (staff pressing Retry, e.g. after
 * fixing the receiver) skips the back-off but still respects the claim guard.
 */
export async function claimNotificationJobs({
  limit = 10,
  bookingId,
  force = false,
}: { limit?: number; bookingId?: string; force?: boolean } = {}): Promise<NotificationJob[]> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows = await sql`UPDATE notification_outbox SET last_attempt_at = NOW() WHERE id IN (
      SELECT id FROM notification_outbox
      WHERE status = 'pending' AND (${bookingId ?? null}::text IS NULL OR booking_id = ${bookingId ?? null})
        AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.id = notification_outbox.booking_id AND b.deleted_at IS NOT NULL)
        AND (last_attempt_at IS NULL OR last_attempt_at <= NOW() - (CASE WHEN ${force} THEN ${NOTIFICATION_CLAIM_GUARD_MINUTES} ELSE GREATEST(${NOTIFICATION_CLAIM_GUARD_MINUTES}, LEAST(5 * POWER(2, attempts - 1), 360)) END) * INTERVAL '1 minute')
      ORDER BY attempts ASC, created_at ASC LIMIT ${limit} FOR UPDATE SKIP LOCKED
    ) RETURNING *`;
    return rows
      .map((r: Record<string, unknown>) => ({
        id: String(r.id),
        bookingId: String(r.booking_id),
        status: r.status as NotificationJob["status"],
        attempts: Number(r.attempts),
        createdAt: isoString(r.created_at),
        lastAttemptAt: isoString(r.last_attempt_at),
      }))
      .sort(
        (a: NotificationJob, b: NotificationJob) => a.attempts - b.attempts || a.createdAt.localeCompare(b.createdAt),
      );
  }
  const db = readDB();
  const now = Date.now();
  const inDeleted = deletedIds(db);
  const due = db
    .notificationJobs!.filter(
      j =>
        j.status === "pending" &&
        !inDeleted.has(j.bookingId) &&
        (!bookingId || j.bookingId === bookingId) &&
        (!j.lastAttemptAt ||
          Date.parse(j.lastAttemptAt) <=
            now - (force ? NOTIFICATION_CLAIM_GUARD_MINUTES : notificationRetryDelayMinutes(j.attempts ?? 0)) * 60_000),
    )
    .sort((a, b) => (a.attempts ?? 0) - (b.attempts ?? 0) || a.createdAt.localeCompare(b.createdAt))
    .slice(0, limit);
  if (!due.length) return [];
  for (const job of due) job.lastAttemptAt = new Date(now).toISOString();
  writeDB(db);
  return due.map(j => ({ ...j }));
}
export async function countNotifications(): Promise<Record<NotificationJob["status"], number>> {
  const counts = { pending: 0, delivered: 0, failed: 0 };
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    for (const r of await sql`SELECT status, COUNT(*)::int AS n FROM notification_outbox WHERE NOT EXISTS (SELECT 1 FROM bookings b WHERE b.id = notification_outbox.booking_id AND b.deleted_at IS NOT NULL) GROUP BY status`)
      if (r.status in counts) counts[r.status as keyof typeof counts] = Number(r.n);
    return counts;
  }
  const db = readDB();
  const inDeleted = deletedIds(db);
  for (const j of db.notificationJobs!) if (j.status in counts && !inDeleted.has(j.bookingId)) counts[j.status]++;
  return counts;
}
/** Requests in Deleted: their notification events wait (unsent, uncounted) until the request is restored or erased. */
const deletedIds = (db: DB) => new Set(db.bookings.filter(b => b.deletedAt).map(b => b.id));
/** Remove an event whose request no longer exists, so it cannot hold a retry slot. */
export async function discardNotification(id: string) {
  if (IS_POSTGRES) {
    const sql = getSQL();
    await sql`DELETE FROM notification_outbox WHERE id = ${id}`;
    return;
  }
  const db = readDB();
  const count = db.notificationJobs!.length;
  db.notificationJobs = db.notificationJobs!.filter(j => j.id !== id);
  if (db.notificationJobs.length !== count) writeDB(db);
}
export async function markNotification(id: string, delivered: boolean) {
  if (IS_POSTGRES) {
    const sql = getSQL();
    await sql`UPDATE notification_outbox SET status = CASE WHEN status = 'delivered' OR ${delivered} THEN 'delivered' WHEN attempts + 1 >= ${MAX_NOTIFICATION_ATTEMPTS} THEN 'failed' ELSE 'pending' END, attempts = attempts + 1 WHERE id = ${id}`;
    return;
  }
  const db = readDB();
  const job = db.notificationJobs!.find(j => j.id === id);
  if (job) {
    job.attempts++;
    job.status =
      job.status === "delivered" || delivered
        ? "delivered"
        : job.attempts >= MAX_NOTIFICATION_ATTEMPTS
          ? "failed"
          : "pending";
    writeDB(db);
  }
}
/** Put failed events back in the queue with a fresh attempt count. Returns how many were requeued. */
export async function requeueFailedNotifications(): Promise<number> {
  if (IS_POSTGRES) {
    await prepareBookingExtensions();
    const sql = getSQL();
    const rows =
      await sql`UPDATE notification_outbox SET status = 'pending', attempts = 0, last_attempt_at = NULL WHERE status = 'failed' RETURNING id`;
    return rows.length;
  }
  const db = readDB();
  const failed = db.notificationJobs!.filter(j => j.status === "failed");
  for (const job of failed) {
    job.status = "pending";
    job.attempts = 0;
    delete job.lastAttemptAt;
  }
  if (failed.length) writeDB(db);
  return failed.length;
}

// ============================================================
// Admin sessions: signing out bumps a version number that every session token carries,
// which ends all sessions of the shared admin account at once.
// ============================================================
export async function getSessionVersion(): Promise<number> {
  if (IS_POSTGRES) {
    await prepareAdminState();
    const sql = getSQL();
    const rows = await sql`SELECT value FROM admin_state WHERE key = 'session_version'`;
    return Number(rows[0]?.value ?? 0);
  }
  return readDB().adminState?.sessionVersion ?? 0;
}
export async function bumpSessionVersion(): Promise<number> {
  if (IS_POSTGRES) {
    await prepareAdminState();
    const sql = getSQL();
    const rows =
      await sql`INSERT INTO admin_state (key, value) VALUES ('session_version', '1') ON CONFLICT (key) DO UPDATE SET value = (admin_state.value::int + 1)::text RETURNING value`;
    return Number(rows[0].value);
  }
  const db = readDB();
  db.adminState = { ...db.adminState, sessionVersion: (db.adminState?.sessionVersion ?? 0) + 1 };
  writeDB(db);
  return db.adminState.sessionVersion!;
}

// ============================================================
// Hotel settings (policies and privacy facts, Admin → Settings). Only values staff changed are stored; the rest
// come from DEFAULT_SETTINGS, so a new default reaches sites that never changed that value.
// ============================================================
const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof HotelSettings)[];
/** Settings that hold a time or a range of times, kept in the house style ("12 noon", "6 am – 10:30 pm"). */
const TIME_SETTINGS = new Set<keyof HotelSettings>(["checkIn", "checkOut", "restaurantHours", "barHours"]);
/**
 * The declared settings in `value`. Times are put in the house style here, on the way in and on the way out, so a
 * value saved before the format was fixed (18 December 2026) shows the same way as a new one.
 */
const storedSettings = (value: unknown): Partial<HotelSettings> => {
  const record = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return Object.fromEntries(
    SETTING_KEYS.filter(k => record[k] !== undefined).map(k => {
      const stored = record[k];
      return [k, TIME_SETTINGS.has(k) && typeof stored === "string" ? houseHours(stored) : stored];
    }),
  );
};
let settingsSetup: Promise<void> | undefined;
async function prepareSettings() {
  if (!IS_POSTGRES) return;
  settingsSetup ??= (async () => {
    await getSQL().query("CREATE TABLE IF NOT EXISTS hotel_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  })().catch(error => {
    settingsSetup = undefined;
    throw error;
  });
  await settingsSetup;
}
async function readStoredSettings(): Promise<Partial<HotelSettings>> {
  if (IS_POSTGRES) {
    await prepareSettings();
    const rows = await getSQL().query("SELECT value FROM hotel_settings WHERE key = 'hotel'");
    return storedSettings(rows[0] ? JSON.parse(String(rows[0].value)) : {});
  }
  return storedSettings(readDB().settings);
}
export async function getSettings(): Promise<HotelSettings> {
  return { ...DEFAULT_SETTINGS, ...(await readStoredSettings()) };
}
/** Saves only the given settings, merged into the stored ones in one step, so two saves never undo each other. */
export async function updateSettings(changes: Partial<HotelSettings>): Promise<HotelSettings> {
  if (IS_POSTGRES) {
    await prepareSettings();
    const rows = await getSQL().query(
      "INSERT INTO hotel_settings (key, value) VALUES ('hotel', $1) ON CONFLICT (key) DO UPDATE SET value = (hotel_settings.value::jsonb || EXCLUDED.value::jsonb)::text RETURNING value",
      [JSON.stringify(storedSettings(changes))],
    );
    return { ...DEFAULT_SETTINGS, ...storedSettings(JSON.parse(String(rows[0]?.value ?? "{}"))) };
  }
  const db = readDB();
  db.settings = { ...storedSettings(db.settings), ...storedSettings(changes) };
  writeDB(db);
  return { ...DEFAULT_SETTINGS, ...db.settings };
}

// ============================================================
// Activity log: who changed what in the admin. Entries name requests by reference, never by guest details.
// ============================================================
/** Entries kept in the local file; Postgres keeps about 13 months. */
const MAX_LOCAL_AUDIT_ENTRIES = 2000;
let auditSetup: Promise<void> | undefined;
async function prepareAudit() {
  if (!IS_POSTGRES) return;
  auditSetup ??= (async () => {
    const sql = getSQL();
    await sql.query(
      "CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT NOW(), actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, target_id TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '')",
    );
    await sql.query("CREATE INDEX IF NOT EXISTS audit_log_at ON audit_log (at DESC)");
  })().catch(error => {
    auditSetup = undefined;
    throw error;
  });
  await auditSetup;
}
export async function addAuditEntry(entry: Omit<AuditEntry, "id" | "at">): Promise<void> {
  const item: AuditEntry = { ...entry, id: crypto.randomUUID(), at: new Date().toISOString() };
  if (IS_POSTGRES) {
    await prepareAudit();
    const sql = getSQL();
    await sql.transaction([
      sql`INSERT INTO audit_log (id, at, actor, action, target, target_id, summary) VALUES (${item.id}, ${item.at}, ${item.actor}, ${item.action}, ${item.target}, ${item.targetId}, ${item.summary})`,
      sql`DELETE FROM audit_log WHERE at < NOW() - INTERVAL '400 days'`,
    ]);
    return;
  }
  const db = readDB();
  db.auditLog = [...(db.auditLog ?? []), item].slice(-MAX_LOCAL_AUDIT_ENTRIES);
  writeDB(db);
}
/** The latest entries, newest first. */
export async function getAuditLog(limit = 200): Promise<AuditEntry[]> {
  if (IS_POSTGRES) {
    await prepareAudit();
    const rows = await getSQL().query("SELECT * FROM audit_log ORDER BY at DESC LIMIT $1", [limit]);
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      at: isoString(r.at),
      actor: String(r.actor),
      action: String(r.action),
      target: String(r.target),
      targetId: String(r.target_id ?? ""),
      summary: String(r.summary ?? ""),
    }));
  }
  return [...(readDB().auditLog ?? [])].reverse().slice(0, limit);
}
