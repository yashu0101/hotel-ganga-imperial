// Input validation for admin edits. Every writable field is declared here with its type and
// limits; anything else in a request body is rejected, so the admin API cannot write
// arbitrary fields (ids, timestamps, unknown keys) into storage.
export type Rule = (
  | { type: "string"; max: number; required?: boolean; default?: string; email?: boolean }
  | { type: "boolean"; default: boolean }
  | { type: "int"; min: number; max: number; default: number }
  | { type: "date" }
  | { type: "enum"; values: readonly string[]; default: string }
  | { type: "list"; maxItems: number; itemMax: number }
  | { type: "imagePath"; default: string; /** "" is allowed (no photo). */ optional?: boolean }
  /** A list of photos in /images/, in order; a photo picked twice is kept once. */
  | { type: "imagePaths"; maxItems: number }
  /** A web-address segment. Input is normalised ("Deluxe King" → "deluxe-king"); "" means "choose one for me". */
  | { type: "slug"; max: number }
) & {
  /** The field as staff know it from the form, for error messages. Defaults to FIELD_LABELS[key]. */
  label?: string;
};
export type Schema = Record<string, Rule>;
export type Parsed = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_PATH = /^\/images\/[\w.-]+\.(jpe?g|png|webp|avif)$/i;

/**
 * Field names in error messages, as the dashboard's English form labels show them: staff read these messages
 * word for word, so they never see a raw key such as "privacyContactEmail".
 */
const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  slug: "Web address",
  title: "Title",
  description: "Description",
  text: "Description",
  image: "Photo path",
  sample: "Sample content",
  active: "Show on website",
  hidden: "Hide from the website",
  location: "Location in the hotel",
  capacity: "Capacity",
  price: "Price",
  position: "Order",
  rate: "Nightly rate (single)",
  doubleRate: "Nightly rate (double)",
  sampleRate: "Sample rate",
  size: "Room size",
  bed: "Bed configuration",
  occupancy: "Maximum occupancy",
  bathroom: "Bathroom",
  view: "View",
  inRoom: "In the room",
  services: "Services and extras",
  tagline: "Tagline",
  photos: "More photos",
  discount: "Badge text",
  code: "Offer code",
  validFrom: "Valid from",
  validTo: "Valid until",
  minAdvanceDays: "Days' notice needed",
  minNights: "Minimum nights",
  includes: "What's included",
  category: "Category",
  area: "Area",
  idealFor: "Ideal for",
  seating: "Seating styles",
  features: "Features",
  role: "Role",
  phone: "Phone",
  bio: "The “About” text",
  whatsapp: "WhatsApp button",
  rating: "Rating",
  city: "City",
  checkIn: "Check-in time",
  checkOut: "Check-out time",
  restaurantHours: "Restaurant hours",
  barHours: "Bar hours",
  cancellation: "Cancellation",
  deposits: "Deposits and payments",
  children: "Children and extra beds",
  identification: "Identification",
  accessibility: "Accessibility",
  responseTime: "Typical response time",
  legalEntity: "Legal business name",
  privacyContactName: "Privacy contact (grievance officer)",
  privacyContactEmail: "Privacy email",
  retentionMonths: "Keep requests for (months)",
  providers: "Services that receive guest details",
  privacyLastUpdated: "Last reviewed",
  bookingStatus: "Status",
  status: "Status",
};
const labelFor = (key: string, rule: Rule) => rule.label ?? FIELD_LABELS[key] ?? key;

/** Lower-case words joined by hyphens, as used in web addresses: "Deluxe Room" → "deluxe-room". */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function check(key: string, rule: Rule, value: unknown): { value: unknown } | { error: string } {
  const label = labelFor(key, rule);
  switch (rule.type) {
    case "string": {
      if (typeof value !== "string") return { error: `${label} must be text.` };
      const v = value.trim();
      if (rule.required && !v) return { error: `${label} is required.` };
      if (rule.email && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
        return { error: `${label} must be an email address, for example name@example.com.` };
      return v.length > rule.max ? { error: `${label} must be ${rule.max} characters or fewer.` } : { value: v };
    }
    case "boolean":
      return typeof value === "boolean" ? { value } : { error: `${label} must be on or off.` };
    case "int":
      return Number.isInteger(value) && (value as number) >= rule.min && (value as number) <= rule.max
        ? { value }
        : { error: `${label} must be a whole number from ${rule.min} to ${rule.max}.` };
    case "date":
      return value === "" || (typeof value === "string" && DATE.test(value) && !isNaN(Date.parse(value)))
        ? { value }
        : { error: `${label} must be a date or left empty.` };
    case "enum":
      return typeof value === "string" && rule.values.includes(value)
        ? { value }
        : { error: `${label} must be one of the listed options.` };
    case "list": {
      if (
        !Array.isArray(value) ||
        value.length > rule.maxItems ||
        value.some(i => typeof i !== "string" || i.trim().length > rule.itemMax)
      )
        return {
          error: `${label} must be a list of up to ${rule.maxItems} items, each ${rule.itemMax} characters or fewer.`,
        };
      return { value: value.map((i: string) => i.trim()).filter(Boolean) };
    }
    case "slug": {
      if (typeof value !== "string") return { error: `${label} must be text.` };
      const v = slugify(value.trim());
      if (value.trim() && !v) return { error: `${label} must contain letters or numbers.` };
      return v.length > rule.max ? { error: `${label} must be ${rule.max} characters or fewer.` } : { value: v };
    }
    case "imagePath":
      if (rule.optional && value === "") return { value };
      return typeof value === "string" && IMAGE_PATH.test(value)
        ? { value }
        : { error: `${label} must be a photo in /images/, for example /images/image-49.jpeg.` };
    case "imagePaths":
      return Array.isArray(value) &&
        value.length <= rule.maxItems &&
        value.every(i => typeof i === "string" && IMAGE_PATH.test(i.trim()))
        ? { value: [...new Set(value.map((i: string) => i.trim()))] }
        : { error: `${label} must be up to ${rule.maxItems} photos in /images/.` };
  }
}

function fallback(rule: Rule): unknown {
  if (rule.type === "date") return "";
  if (rule.type === "list" || rule.type === "imagePaths") return [];
  if (rule.type === "string") return rule.default ?? "";
  if (rule.type === "slug") return "";
  return rule.default;
}

/** Validate a request body. `partial` (updates) only checks the fields that are present. */
export function parseInput(schema: Schema, body: unknown, { partial = false } = {}): Parsed {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Expected a JSON object" };
  const input = body as Record<string, unknown>;
  const unknown = Object.keys(input).filter(k => !(k in schema));
  if (unknown.length) return { ok: false, error: `Unknown field: ${unknown.join(", ")}` };
  const data: Record<string, unknown> = {};
  for (const [key, rule] of Object.entries(schema)) {
    if (!(key in input) || input[key] === undefined) {
      if (partial) continue;
      if (rule.type === "string" && rule.required) return { ok: false, error: `${labelFor(key, rule)} is required.` };
      data[key] = fallback(rule);
      continue;
    }
    const result = check(key, rule, input[key]);
    if ("error" in result) return { ok: false, error: result.error };
    data[key] = result.value;
  }
  if (partial && !Object.keys(data).length) return { ok: false, error: "Nothing to update" };
  return { ok: true, data };
}

export const ROOM_SCHEMA: Schema = {
  name: { type: "string", max: 80, required: true },
  /** "" when adding: made from the name. "" when editing: the current address is kept. */
  slug: { type: "slug", max: 80 },
  /** One short line shown in italics under the room's name; "" = none. */
  tagline: { type: "string", max: 80 },
  text: { type: "string", max: 600 },
  image: { type: "imagePath", default: "/images/image-49.jpeg" },
  /** Photos shown after `image` on the room's page. */
  photos: { type: "imagePaths", maxItems: 8 },
  rate: { type: "string", max: 40 },
  doubleRate: { type: "string", max: 40 },
  /** The rates are sample content (listed in the launch checklist until staff untick it). */
  sampleRate: { type: "boolean", default: false },
  sample: { type: "boolean", default: false, label: "Representative photo" },
  hidden: { type: "boolean", default: false },
  size: { type: "string", max: 80 },
  bed: { type: "string", max: 80 },
  occupancy: { type: "string", max: 80 },
  bathroom: { type: "string", max: 80 },
  location: { type: "string", max: 120 },
  view: { type: "string", max: 80 },
  inRoom: { type: "list", maxItems: 20, itemMax: 80 },
  services: { type: "list", maxItems: 20, itemMax: 80 },
};
export const OFFER_SCHEMA: Schema = {
  title: { type: "string", max: 100, required: true },
  description: { type: "string", max: 500 },
  discount: { type: "string", max: 40 },
  code: { type: "string", max: 30 },
  validFrom: { type: "date" },
  validTo: { type: "date" },
  active: { type: "boolean", default: true },
  minAdvanceDays: { type: "int", min: 0, max: 365, default: 0 },
  minNights: { type: "int", min: 0, max: 30, default: 0 },
  sample: { type: "boolean", default: false },
};
export const BANQUET_SCHEMA: Schema = {
  name: { type: "string", max: 100, required: true },
  description: { type: "string", max: 600 },
  capacity: { type: "string", max: 60 },
  price: { type: "string", max: 40 },
  includes: { type: "list", maxItems: 20, itemMax: 80 },
  active: { type: "boolean", default: true },
  sample: { type: "boolean", default: false },
};
export const DINING_CATEGORIES = ["breakfast", "lunch", "dinner", "room-service", "event-catering", "bar"] as const;
export const DINING_SCHEMA: Schema = {
  name: { type: "string", max: 100, required: true },
  description: { type: "string", max: 400 },
  price: { type: "string", max: 40 },
  category: { type: "enum", values: DINING_CATEGORIES, default: "dinner" },
  active: { type: "boolean", default: true },
  sample: { type: "boolean", default: false },
};
/** “Meet our team” on the Contact page (Admin → Team). No photo shows the person's initials. */
export const TEAM_SCHEMA: Schema = {
  name: { type: "string", max: 80, required: true },
  role: { type: "string", max: 100 },
  phone: { type: "string", max: 25 },
  // Paragraphs separated by a blank line; the Managing Director's runs to four (about 960 characters).
  bio: { type: "string", max: 1500 },
  whatsapp: { type: "boolean", default: false },
  image: { type: "imagePath", default: "", optional: true, label: "Photo" },
  active: { type: "boolean", default: true },
  position: { type: "int", min: 0, max: 99, default: 0 },
};
/** Banquet halls (Admin → Halls). Empty facts are hidden from guests; the photo is flagged when it is representative. */
export const HALL_SCHEMA: Schema = {
  name: { type: "string", max: 80, required: true },
  /** "" when adding: made from the name. "" when editing: the current address is kept. */
  slug: { type: "slug", max: 80 },
  location: { type: "string", max: 80 },
  capacity: { type: "string", max: 60 },
  area: { type: "string", max: 60 },
  description: { type: "string", max: 800 },
  idealFor: { type: "list", maxItems: 12, itemMax: 60 },
  seating: { type: "list", maxItems: 12, itemMax: 60 },
  features: { type: "list", maxItems: 20, itemMax: 80 },
  image: { type: "imagePath", default: "/images/image-48.jpeg" },
  // Staff can only pick the representative photos, so a new hall is flagged until they untick it.
  sample: { type: "boolean", default: true, label: "Representative photo" },
  active: { type: "boolean", default: true },
  position: { type: "int", min: 0, max: 99, default: 0 },
};
/** Hotel policies and privacy facts (Admin → Settings). Always saved as partial updates. */
export const SETTINGS_SCHEMA: Schema = {
  checkIn: { type: "string", max: 40 },
  checkOut: { type: "string", max: 40 },
  restaurantHours: { type: "string", max: 80 },
  barHours: { type: "string", max: 80 },
  cancellation: { type: "string", max: 400 },
  deposits: { type: "string", max: 400 },
  children: { type: "string", max: 400 },
  identification: { type: "string", max: 400 },
  accessibility: { type: "string", max: 400 },
  responseTime: { type: "string", max: 80 },
  legalEntity: { type: "string", max: 150 },
  privacyContactName: { type: "string", max: 100 },
  privacyContactEmail: { type: "string", max: 150, email: true },
  retentionMonths: { type: "int", min: 0, max: 120, default: 0 },
  providers: { type: "list", maxItems: 10, itemMax: 120 },
  privacyLastUpdated: { type: "string", max: 40 },
};
export const REVIEW_SCHEMA: Schema = {
  name: { type: "string", max: 80, required: true, label: "Guest name" },
  rating: { type: "int", min: 1, max: 5, default: 5 },
  text: { type: "string", max: 800, label: "Review" },
  city: { type: "string", max: 60 },
  active: { type: "boolean", default: true, label: "Approved" },
};
export const BOOKING_STATUSES = ["pending", "confirmed", "checked-in", "checked-out", "cancelled"] as const;
export const BOOKING_UPDATE_SCHEMA: Schema = {
  bookingStatus: { type: "enum", values: BOOKING_STATUSES, default: "pending" },
};
export const ENQUIRY_STATUSES = ["new", "contacted", "confirmed", "cancelled"] as const;
export const ENQUIRY_UPDATE_SCHEMA: Schema = { status: { type: "enum", values: ENQUIRY_STATUSES, default: "new" } };
