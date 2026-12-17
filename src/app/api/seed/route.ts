import { NextResponse } from "next/server";
import { initDB } from "@/lib/db-schema";
import { addRoom, prepareStorage } from "@/lib/db";
import { SITE_CONFIG } from "@/lib/config";
import { neon } from "@neondatabase/serverless";
import { verifySession } from "@/lib/auth";

export async function POST() {
  const session = await verifySession();
  if (!session.authenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "No DATABASE_URL configured" }, { status: 400 });
  }
  if (process.env.ALLOW_DATABASE_SEED !== "true") {
    return NextResponse.json({ error: "Seeding disabled" }, { status: 403 });
  }

  const sql = neon(process.env.DATABASE_URL);

  // Create tables, then apply the additive changes (newer columns, outbox, admin state) up front.
  await initDB();
  await prepareStorage();

  // Reviews are never seeded: only real, verified guest reviews may be added (through the admin).

  // Migrate: add coupon codes to existing seeded offers that don't have them.
  await sql`UPDATE offers SET code = 'EARLY20' WHERE id = 'offer-001' AND (code IS NULL OR code = '')`;
  await sql`UPDATE offers SET code = 'WEEKEND15' WHERE id = 'offer-002' AND (code IS NULL OR code = '')`;
  await sql`UPDATE offers SET code = 'HONEYMOON' WHERE id = 'offer-003' AND (code IS NULL OR code = '')`;

  const existing = await sql`SELECT COUNT(*) as cnt FROM rooms`;
  if (Number(existing[0].cnt) > 0) {
    return NextResponse.json({ message: "Database already seeded." });
  }

  // Seed rooms from the built-in content, so they get their web address, facts and inclusions.
  for (const room of SITE_CONFIG.rooms) await addRoom(room);

  // Everything below is sample content, except the event catering price the hotel gave (December 2026): offers start
  // switched off, and every sample is flagged so the admin launch checklist lists it until staff approve, change or
  // remove it.
  await sql`INSERT INTO offers (id, title, description, discount, code, valid_from, valid_to, active, min_advance_days, min_nights, sample, created_at) VALUES
    ('offer-001', 'Early Bird Discount', 'Send your request at least 30 days before you arrive. If your stay qualifies, we apply the discount when we confirm your rate.', '20%', 'EARLY20', '2026-10-01', '2027-03-31', false, 30, 0, true, NOW()),
    ('offer-002', 'Weekend Getaway', 'Reduced rates for a two-night weekend stay, Friday to Sunday. We confirm your rate when we reply to your request.', '15%', 'WEEKEND15', '2026-11-01', '2027-02-28', false, 0, 2, true, NOW()),
    ('offer-003', 'Honeymoon Package', 'A stay in our Suite, with the room decorated for the occasion.', 'Complimentary extras', 'HONEYMOON', '2026-10-01', '2027-12-31', false, 0, 0, true, NOW())`;

  // Seed banquet packages
  await sql`INSERT INTO banquet_packages (id, name, description, capacity, price, includes, active, sample, created_at) VALUES
    ('banq-001', 'Silver Package', 'Suited to birthday parties and smaller family gatherings.', 'Up to 100 guests', '', '["Hall rental","Hall decoration","Sound system","Catering"]', true, true, NOW()),
    ('banq-002', 'Gold Package', 'Suited to wedding receptions and corporate events.', 'Up to 200 guests', '', '["Hall rental","Hall decoration","Sound system","Catering","Stage set-up"]', true, true, NOW()),
    ('banq-003', 'Platinum Package', 'Everything in the Gold Package, plus floral decoration.', 'Up to 300 guests', '', '["Hall rental","Floral decoration","Sound system","Catering","Stage and lighting"]', true, true, NOW())`;

  // Seed dining options
  await sql`INSERT INTO dining_options (id, name, description, price, category, active, sample, created_at) VALUES
    ('din-001', 'Breakfast Buffet', 'A rich spread of Indian and continental options including fresh juices, eggs, parathas, cereals and more.', '₹500 per person', 'breakfast', true, true, NOW()),
    ('din-002', 'Lunch Thali', 'Traditional North Indian thali with dal, paneer, seasonal vegetables, rice, roti and dessert.', '₹600 per person', 'lunch', true, true, NOW()),
    ('din-003', 'À la carte', 'An evening menu of Indian specialities and international dishes, ordered à la carte.', '₹800–₹1,500 per person', 'dinner', true, true, NOW()),
    ('din-004', 'Room Service', 'Snacks and full meals served in your room between 6 am and 10:30 pm.', '₹300–₹1,200', 'room-service', true, true, NOW()),
    ('din-005', 'Event Catering', 'Tailored catering for weddings, banquets and private parties, with vegetarian and non-vegetarian menus.', 'From ₹1,000 per plate', 'event-catering', true, false, NOW())`;

  return NextResponse.json({ success: true, message: "Database seeded successfully" });
}
