import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import path from "node:path";
import * as nodeCrypto from "node:crypto";
import { createHmac } from "node:crypto";
import * as jose from "jose";
// Silent logger used unless a test passes its own "@/lib/log" mock.
const silentLog = { logError: () => {}, logWarning: () => {} };
function load(file, mocks = {}, runtime = {}) {
  mocks = { "@/lib/log": silentLog, ...mocks };
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiledModule = { exports: {} };
  new Function("require", "module", "exports", "process", "fetch", source)(
    id => {
      if (!(id in mocks)) throw Error("Unexpected dependency: " + id);
      return mocks[id];
    },
    compiledModule,
    compiledModule.exports,
    runtime.process || process,
    runtime.fetch || fetch,
  );
  return compiledModule.exports;
}
const dates = load("src/lib/reservation.ts");
const hotelContent = load("src/lib/hotel-content.ts");
const timeFormat = load("src/lib/time-format.ts");
// The admin's request labels share the hall prefix with the server's request rules.
const loadFormat = () => load("src/components/admin/format.ts", { "@/lib/reservation": dates });
// Arrival dates must be within two years, so tests use dates a month ahead.
const inDays = n => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const future = inDays(30),
  futureOut = inDays(32);
const response = { NextResponse: { json: (value, options = {}) => Response.json(value, options) } };
const records = [];
const db = {
  StorageUnavailableError: class extends Error {},
  getRooms: async () => [{ name: "Deluxe Room", hidden: false }],
  getBanquetPackages: async () => [{ name: "Gold", active: true }],
  getHalls: async () => [
    { name: "Fourth-floor banquet hall", active: true },
    { name: "Lower-level banquet hall", active: false },
  ],
  getOffers: async () => [
    {
      title: "Early Bird",
      discount: "20%",
      code: "EARLY20",
      validFrom: "2000-01-01",
      validTo: "2999-12-31",
      active: true,
    },
    { title: "Old", discount: "10%", code: "OLD10", validFrom: "2000-01-01", validTo: "2000-12-31", active: true },
  ],
  addBooking: async b => {
    records.push(b);
    return { ...b, id: "request-reference" };
  },
};
const offersForTests = db.getOffers;
const jsonBody = load("src/lib/json-body.ts");
const booking = load("src/app/api/book/route.ts", {
  "@/lib/json-body": jsonBody,
  "@/lib/notifications": { deliverNotifications: async () => ({ configured: false }) },
  "next/server": response,
  "@/lib/db": db,
  "@/lib/reservation": dates,
  "@/lib/request-limit": { allowRequest: () => true, clientKey: () => "test" },
});
const payload = {
  name: "Test Guest",
  mobile: "+919999999999",
  email: "",
  roomType: "Deluxe Room",
  checkin: future,
  checkout: futureOut,
  guests: 2,
};
const request = b =>
  new Request("http://localhost/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
test("rejects impossible dates, past dates and non-overnight stays", () => {
  assert.equal(dates.validDate("2099-02-30"), false);
  assert.ok(dates.dateError("2000-01-01", "2000-01-02", true));
  assert.ok(dates.dateError(future, future, true));
  assert.ok(dates.dateError(future, "", true));
  assert.equal(dates.dateError(future, "", false), "");
});
test("accepts multiple requests for the same category without falsely reserving all inventory", async () => {
  assert.equal((await booking.POST(request(payload))).status, 201);
  assert.equal((await booking.POST(request(payload))).status, 201);
  assert.equal(records.length, 2);
  assert.equal(records[0].amount, 0);
});
test("rejects unknown rooms, invalid guest counts and incomplete stays", async () => {
  for (const change of [
    { roomType: "Invalid" },
    { guests: -1 },
    { guests: 1.5 },
    { guests: 21 },
    { checkout: "" },
    { checkin: "2099-02-30" },
    { email: "bad" },
    { mobile: "(((((-----" },
    { mobile: "+91 98765 43210 12345" },
    { mobile: "98765x43210" },
    { name: "  " },
  ])
    assert.equal((await booking.POST(request({ ...payload, ...change }))).status, 400);
});
test("checks phone numbers with one rule shared by the form and the server", async () => {
  for (const ok of ["+91 98765 43210", "(022) 1234-5678", "9876543210"]) assert.equal(dates.phoneError(ok), "");
  for (const bad of ["", "12345", "(((((-----", "+1234567890123456", "98765x43210", "+91 " + "9".repeat(30)])
    assert.ok(dates.phoneError(bad), bad);
  const res = await booking.POST(request({ ...payload, mobile: "12345" }));
  assert.equal((await res.json()).error, dates.phoneError("12345"));
});
test("formats request dates for guests instead of showing ISO dates", () => {
  assert.equal(dates.displayDate("2026-12-05"), "Sat, 5 Dec 2026", "no comma before the year");
  assert.equal(dates.displayDate("2026-12-05", false), "Sat, 5 Dec");
  assert.equal(dates.displayDate("not-a-date"), "not-a-date");
});
test("accepts single-day event request and only exposes request reference", async () => {
  const result = await booking.POST(request({ ...payload, roomType: "Banquet - Gold", checkout: "", guests: 100 }));
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { success: true, reference: "request-reference" });
});
// Admin routes: load a route with the real validation + admin-route modules and a fake db/session.
const validation = load("src/lib/validation.ts");
class StorageUnavailableError extends Error {}
class ConflictError extends Error {}
class RoomAddressTakenError extends ConflictError {}
class OfferCodeTakenError extends ConflictError {}
class HallSlugTakenError extends ConflictError {}
/** `audits` collects activity-log entries; "throw" makes writing them fail. */
function adminRoute(name, db, authenticated, revalidated = [], audits = []) {
  const adminRouteModule = load("src/lib/admin-route.ts", {
    "next/server": response,
    "next/cache": { revalidatePath: (...a) => revalidated.push(a) },
    "@/lib/auth": {
      verifySession: async () => (authenticated ? { authenticated, email: "staff@hotel.in" } : { authenticated }),
    },
    "@/lib/db": {
      StorageUnavailableError,
      ConflictError,
      addAuditEntry: async entry => {
        if (audits === "throw") throw Error("audit storage down");
        audits.push(entry);
      },
    },
    "@/lib/validation": validation,
  });
  return load("src/app/api/" + name + "/route.ts", {
    "next/server": response,
    "@/lib/admin-route": adminRouteModule,
    "@/lib/db": db,
    "@/lib/validation": validation,
    "@/lib/reservation": dates,
  });
}
const jsonRequest = (method, body, query = "") =>
  new Request("http://localhost/api/x" + query, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test("unauthenticated users cannot read private data or change anything", async () => {
  const forbidden = async () => {
    throw Error("must not touch storage");
  };
  const db = new Proxy(
    {},
    { get: (_, key) => (key === "StorageUnavailableError" ? StorageUnavailableError : forbidden) },
  );
  for (const name of ["rooms", "offers", "reviews", "dining", "team", "banquet", "halls", "enquiries", "bookings"]) {
    const route = adminRoute(name, db, false);
    for (const method of ["POST", "PATCH", "DELETE"])
      if (route[method])
        assert.equal(
          (await route[method](jsonRequest(method, { id: "x", name: "x" }, "?id=x"))).status,
          401,
          name + " " + method,
        );
  }
  for (const name of ["offers", "reviews", "dining", "team", "enquiries", "bookings"])
    assert.equal((await adminRoute(name, db, false).GET()).status, 401, name + " GET");
});

test("guests only receive visible rooms and active packages from the public endpoints", async () => {
  const rooms = adminRoute(
    "rooms",
    {
      getRooms: async () => [
        { id: "a", name: "A" },
        { id: "b", name: "B", hidden: true },
      ],
    },
    false,
  );
  assert.deepEqual(
    (await (await rooms.GET()).json()).map(r => r.id),
    ["a"],
  );
  const banquet = adminRoute(
    "banquet",
    {
      getBanquetPackages: async () => [
        { id: "p", active: true },
        { id: "q", active: false },
      ],
    },
    false,
  );
  assert.deepEqual(
    (await (await banquet.GET()).json()).map(p => p.id),
    ["p"],
  );
  const halls = adminRoute(
    "halls",
    {
      getHalls: async () => [
        { id: "h1", active: true },
        { id: "h2", active: false },
      ],
    },
    false,
  );
  assert.deepEqual(
    (await (await halls.GET()).json()).map(h => h.id),
    ["h1"],
    "guests only receive active halls",
  );
});

test("admin edits accept only declared, valid fields and refresh the public pages", async () => {
  const saved = [];
  const revalidated = [];
  const db = {
    addOffer: async d => (saved.push(d), { ...d, id: "o1" }),
    updateOffer: async (id, d) => (saved.push(d), id === "o1" ? { id, ...d } : null),
  };
  const offers = adminRoute("offers", db, true, revalidated);
  assert.equal(
    (await offers.POST(jsonRequest("POST", { title: "Monsoon", id: "forged" }))).status,
    400,
    "unknown field rejected",
  );
  assert.equal((await offers.POST(jsonRequest("POST", { title: "  " }))).status, 400, "blank title rejected");
  assert.equal(
    (await offers.POST(jsonRequest("POST", { title: "Monsoon", validTo: "31/12/2099" }))).status,
    400,
    "bad date rejected",
  );
  assert.equal(
    (await offers.POST(jsonRequest("POST", { title: "Monsoon", active: "yes" }))).status,
    400,
    "non-boolean rejected",
  );
  const created = await offers.POST(jsonRequest("POST", { title: " Monsoon ", discount: "20% off" }));
  assert.equal(created.status, 201);
  assert.deepEqual(saved.at(-1), {
    title: "Monsoon",
    description: "",
    discount: "20% off",
    code: "",
    validFrom: "",
    validTo: "",
    active: true,
    minAdvanceDays: 0,
    minNights: 0,
    sample: false,
  });
  assert.equal((await created.json()).item.id, "o1");
  assert.equal((await offers.PATCH(jsonRequest("PATCH", { id: "o1", active: false }))).status, 200);
  assert.deepEqual(saved.at(-1), { active: false }, "partial update touches only the given field");
  assert.equal((await offers.PATCH(jsonRequest("PATCH", { id: "missing", active: false }))).status, 404);
  assert.equal((await offers.PATCH(jsonRequest("PATCH", { id: "o1", createdAt: "x" }))).status, 400);
  assert.ok(revalidated.length >= 2 && revalidated.every(a => a[0] === "/" && a[1] === "layout"));
});

test("booking and enquiry updates only change a valid status", async () => {
  const changes = [];
  const bookings = adminRoute("bookings", { updateBooking: async (id, d) => (changes.push(d), { id, ...d }) }, true);
  assert.equal((await bookings.PATCH(jsonRequest("PATCH", { id: "b1", paymentStatus: "paid" }))).status, 400);
  assert.equal((await bookings.PATCH(jsonRequest("PATCH", { id: "b1", bookingStatus: "teleported" }))).status, 400);
  assert.equal((await bookings.PATCH(jsonRequest("PATCH", { id: "b1", bookingStatus: "confirmed" }))).status, 200);
  assert.deepEqual(changes, [{ bookingStatus: "confirmed" }]);
  const enquiries = adminRoute("enquiries", { updateEnquiryStatus: async (id, status) => ({ id, status }) }, true);
  assert.equal((await enquiries.PATCH(jsonRequest("PATCH", { id: "e1", status: "contacted" }))).status, 200);
  assert.equal((await enquiries.PATCH(jsonRequest("PATCH", { id: "e1", status: "deleted" }))).status, 400);
});

test("read-only storage gives staff a clear 503 instead of a crash", async () => {
  const rooms = adminRoute(
    "rooms",
    {
      StorageUnavailableError,
      addRoom: async () => {
        throw new StorageUnavailableError("Storage is read-only.");
      },
    },
    true,
  );
  const res = await rooms.POST(jsonRequest("POST", { name: "Suite" }));
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /read-only/);
});

test("rate limiter blocks excessive attempts per key", () => {
  const limiter = load("src/lib/request-limit.ts");
  assert.equal(limiter.allowRequest("test", 2), true);
  assert.equal(limiter.allowRequest("test", 2), true);
  assert.equal(limiter.allowRequest("test", 2), false);
});
test("rate limiter never locks everyone out when an attacker floods it with new keys", () => {
  const limiter = load("src/lib/request-limit.ts");
  for (let i = 0; i < 20000; i++) limiter.allowRequest("flood:" + i, 5);
  assert.equal(limiter.allowRequest("real-guest", 5), true);
});
test("client key comes from the proxy-provided address, not from form fields", () => {
  const limiter = load("src/lib/request-limit.ts");
  assert.equal(limiter.clientKey(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })), "203.0.113.7");
  assert.equal(limiter.clientKey(new Headers({ "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(limiter.clientKey(new Headers()), "unknown");
});
test("failed logins are limited per address and per account, and success clears the address", () => {
  const limiter = load("src/lib/request-limit.ts");
  for (let i = 0; i < 10; i++) {
    assert.equal(limiter.loginAllowed("1.1.1.1", "admin@x"), true);
    limiter.recordLoginFailure("1.1.1.1", "admin@x");
  }
  assert.equal(limiter.loginAllowed("1.1.1.1", "admin@x"), false);
  assert.equal(limiter.loginAllowed("2.2.2.2", "admin@x"), true, "another address is not locked out by one attacker");
  limiter.recordLoginSuccess("1.1.1.1");
  assert.equal(limiter.loginAllowed("1.1.1.1", "admin@x"), true);
});

test("validates and persists requested room counts", async () => {
  assert.equal((await booking.POST(request({ ...payload, roomsRequested: 0 }))).status, 400);
  assert.equal((await booking.POST(request({ ...payload, roomsRequested: 11 }))).status, 400);
  assert.equal((await booking.POST(request({ ...payload, roomsRequested: 2.5 }))).status, 400);
  assert.equal((await booking.POST(request({ ...payload, roomsRequested: 3 }))).status, 201);
  assert.equal(records.at(-1).roomsRequested, 3);
});

test("requests are tied to the room's id, so a rename does not break or misfile them", async () => {
  const saved = [];
  const route = load("src/app/api/book/route.ts", {
    "@/lib/json-body": jsonBody,
    "@/lib/notifications": { deliverNotifications: async () => ({ configured: false }) },
    "next/server": response,
    "@/lib/db": {
      ...db,
      getRooms: async () => [
        { id: "7", name: "Deluxe King Room", hidden: false },
        { id: "8", name: "Old Room", hidden: true },
      ],
      addBooking: async b => (saved.push(b), { ...b, id: "ref" }),
    },
    "@/lib/reservation": dates,
    "@/lib/request-limit": { allowRequest: () => true, clientKey: () => "test" },
  });
  // The guest loaded the form before staff renamed "Deluxe Room" to "Deluxe King Room".
  assert.equal((await route.POST(request({ ...payload, roomType: "Deluxe Room", roomId: "7" }))).status, 201);
  assert.equal(saved.at(-1).roomId, "7");
  assert.equal(saved.at(-1).roomType, "Deluxe King Room", "stored under the room's current name");
  assert.equal((await route.POST(request({ ...payload, roomId: "8" }))).status, 400, "hidden rooms are refused");
  assert.equal((await route.POST(request({ ...payload, roomId: "99" }))).status, 400, "unknown ids are refused");
  assert.equal(
    (await route.POST(request({ ...payload, roomType: "Deluxe King Room" }))).status,
    201,
    "pages without the id still match by name",
  );
  assert.equal(saved.at(-1).roomId, "7");
});

test("local booking and its notification event are persisted in one atomic file replacement", async () => {
  const files = new Map([["/virtual/data/db.json", JSON.stringify({ bookings: [], config: { rooms: [] } })]]);
  let renames = 0;
  const fakeFs = {
    readFileSync: p => files.get(p),
    writeFileSync: (p, v) => files.set(p, v),
    existsSync: p => files.has(p) || p === "/virtual/data",
    mkdirSync: () => {},
    renameSync: (a, b) => {
      renames++;
      files.set(b, files.get(a));
      files.delete(a);
    },
    unlinkSync: p => files.delete(p),
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: fakeFs },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
    },
    { process: { env: {}, cwd: () => "/virtual" } },
  );
  const saved = await dbModule.addBooking({
    ...payload,
    roomsRequested: 2,
    gender: "other",
    country: "",
    city: "",
    amount: 0,
  });
  const result = JSON.parse(files.get("/virtual/data/db.json"));
  assert.equal(renames, 1);
  assert.equal(result.bookings[0].id, saved.id);
  assert.equal(result.notificationJobs[0].bookingId, saved.id);
  assert.equal(result.notificationJobs[0].status, "pending");
  files.set("/virtual/data/db.json", "broken JSON");
  await assert.rejects(() => dbModule.getBookings());
  assert.equal(files.get("/virtual/data/db.json"), "broken JSON");
});

test("a notification that keeps failing is marked failed and can be requeued", async () => {
  const files = new Map([["/virtual/data/db.json", JSON.stringify({ bookings: [], config: { rooms: [] } })]]);
  const fakeFs = {
    readFileSync: p => files.get(p),
    writeFileSync: (p, v) => files.set(p, v),
    existsSync: p => files.has(p) || p === "/virtual/data",
    mkdirSync: () => {},
    renameSync: (a, b) => {
      files.set(b, files.get(a));
      files.delete(a);
    },
    unlinkSync: p => files.delete(p),
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: fakeFs },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
    },
    { process: { env: {}, cwd: () => "/virtual" } },
  );
  const saved = await dbModule.addBooking({ ...payload, gender: "other", country: "", city: "", amount: 0 });
  const job = () => JSON.parse(files.get("/virtual/data/db.json")).notificationJobs[0];
  for (let i = 1; i < dbModule.MAX_NOTIFICATION_ATTEMPTS; i++) await dbModule.markNotification(saved.id, false);
  assert.equal(job().status, "pending");
  await dbModule.markNotification(saved.id, false);
  assert.equal(job().status, "failed");
  assert.equal(await dbModule.requeueFailedNotifications(), 1);
  assert.deepEqual([job().status, job().attempts], ["pending", 0]);
  await dbModule.markNotification(saved.id, true);
  assert.equal(job().status, "delivered");
  assert.equal(await dbModule.requeueFailedNotifications(), 0);
});

// db.ts on the JSON backend over an in-memory file.
function jsonDb(initial) {
  const files = new Map([
    ["/virtual/data/db.json", JSON.stringify({ bookings: [], config: { rooms: [] }, ...initial })],
  ]);
  const fakeFs = {
    readFileSync: p => files.get(p),
    writeFileSync: (p, v) => files.set(p, v),
    existsSync: p => files.has(p) || p === "/virtual/data",
    mkdirSync: () => {},
    renameSync: (a, b) => {
      files.set(b, files.get(a));
      files.delete(a);
    },
    unlinkSync: p => files.delete(p),
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: fakeFs },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
    },
    { process: { env: {}, cwd: () => "/virtual" } },
  );
  return { dbModule, stored: () => JSON.parse(files.get("/virtual/data/db.json")) };
}

test("retries take due events least-attempted first, back off after failures and skip claimed ones", async () => {
  const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString();
  const job = (id, extra) => ({ id, bookingId: "b-" + id, status: "pending", attempts: 0, ...extra });
  const { dbModule } = jsonDb({
    notificationJobs: [
      // 5 failures → 80 minutes' wait, long passed.
      ...Array.from({ length: 10 }, (_, i) =>
        job("busy-" + i, { attempts: 5, createdAt: "2026-01-0" + i, lastAttemptAt: ago(200) }),
      ),
      job("new-1", { createdAt: "2026-02-01" }),
      job("new-2", { createdAt: "2026-02-02" }),
      job("waiting", { attempts: 3, createdAt: "2026-01-01", lastAttemptAt: ago(10) }), // needs 20 minutes
      job("failed", { status: "failed", attempts: 8, createdAt: "2026-01-01" }),
      job("done", { status: "delivered", attempts: 1, createdAt: "2026-01-01" }),
    ],
  });
  assert.deepEqual([0, 1, 2, 3, 7, 8, 20].map(dbModule.notificationRetryDelayMinutes), [5, 5, 10, 20, 320, 360, 360]);
  const first = await dbModule.claimNotificationJobs({ limit: 10 });
  assert.equal(first.length, 10);
  assert.deepEqual(
    first.map(j => j.id),
    ["new-1", "new-2", ...Array.from({ length: 8 }, (_, i) => "busy-" + i)],
  );
  // Claimed events are stamped, so an overlapping run only gets the rest, and nothing is sent twice.
  assert.deepEqual(
    (await dbModule.claimNotificationJobs({ limit: 10 })).map(j => j.id),
    ["busy-8", "busy-9"],
  );
  assert.deepEqual(await dbModule.claimNotificationJobs(), []);
  assert.deepEqual(await dbModule.countNotifications(), { pending: 13, delivered: 1, failed: 1 });
  // A staff retry skips the 20-minute back-off of "waiting", but nothing picked up in the last 5 minutes.
  assert.deepEqual(
    (await dbModule.claimNotificationJobs({ force: true })).map(j => j.id),
    ["waiting"],
  );
  assert.deepEqual(await dbModule.claimNotificationJobs({ force: true }), []);
});

test("staff retries are forced; automatic and post-request deliveries respect the back-off", async () => {
  const claims = [];
  const notifications = load(
    "src/lib/notifications.ts",
    {
      "node:crypto": { createHmac },
      "@/lib/db": { claimNotificationJobs: async options => (claims.push(options), []) },
    },
    {
      process: {
        env: {
          NOTIFICATION_WEBHOOK_URL: "https://notifications.example.test/hotel",
          NOTIFICATION_WEBHOOK_SECRET: "test-secret-that-is-at-least-32-characters",
        },
      },
    },
  );
  await notifications.deliverNotifications();
  await notifications.deliverNotifications("booking-1");
  await notifications.deliverNotifications(undefined, { force: true });
  assert.deepEqual(
    claims.map(c => [c.bookingId, c.force]),
    [
      [undefined, false],
      ["booking-1", false],
      [undefined, true],
    ],
  );
  const route = load("src/app/api/notifications/route.ts", {
    "next/server": response,
    "@/lib/db": { requeueFailedNotifications: async () => 2, getSettings: async () => ({ retentionMonths: 24 }) },
    "@/lib/notifications": {
      notificationConfigured: () => true,
      scheduledJobsConfigured: () => false,
      deliverNotifications: async (bookingId, options) => (claims.push({ bookingId, ...options }), { delivered: 0 }),
    },
    "@/lib/admin-route": {
      isAdmin: async () => true,
      json: (body, status = 200) => Response.json(body, { status }),
      readBody: async req => req.json().catch(() => undefined),
      serverError: () => Response.json({}, { status: 500 }),
      unauthorized: () => Response.json({}, { status: 401 }),
    },
  });
  const posted = await route.POST(
    new Request("http://x", { method: "POST", body: JSON.stringify({ action: "requeue" }) }),
  );
  assert.deepEqual(await posted.json(), { delivered: 0, requeued: 2 });
  assert.deepEqual(claims.at(-1), { bookingId: undefined, force: true });
});

test("delivery looks up each request and discards events whose request was deleted", async () => {
  const discarded = [],
    marked = [],
    sent = [];
  const notifications = load(
    "src/lib/notifications.ts",
    {
      "node:crypto": { createHmac },
      "@/lib/db": {
        claimNotificationJobs: async () => [
          { id: "orphan", bookingId: "gone", attempts: 0 },
          { id: "event-1", bookingId: "booking-1", attempts: 0 },
        ],
        getBooking: async id => (id === "booking-1" ? { ...payload, id } : null),
        isBookingInDeleted: async () => false,
        discardNotification: async id => discarded.push(id),
        markNotification: async (id, ok) => marked.push([id, ok]),
      },
    },
    {
      process: {
        env: {
          NOTIFICATION_WEBHOOK_URL: "https://notifications.example.test/hotel",
          NOTIFICATION_WEBHOOK_SECRET: "test-secret-that-is-at-least-32-characters",
        },
      },
      fetch: async (url, options) => (sent.push(options.headers["Idempotency-Key"]), { ok: true }),
    },
  );
  assert.equal((await notifications.deliverNotifications()).delivered, 1);
  assert.deepEqual(discarded, ["orphan"]);
  assert.deepEqual(sent, ["event-1"]);
  assert.deepEqual(marked, [["event-1", true]]);
});

test("retention deletes only requests whose sent date and requested dates are past the cutoff", async () => {
  const booking = (id, createdAt, checkin, checkout) => ({ ...payload, id, createdAt, checkin, checkout });
  const { dbModule, stored } = jsonDb({
    bookings: [
      booking("old", "2024-01-05T10:00:00.000Z", "2024-02-01", "2024-02-03"),
      booking("old-request-future-stay", "2024-01-05T10:00:00.000Z", "2027-01-01", "2027-01-03"),
      booking("recent", "2026-10-01T10:00:00.000Z", "2026-12-01", "2026-12-02"),
    ],
    enquiries: [
      { id: "e-old", createdAt: "2023-05-01T00:00:00.000Z", checkin: "", checkout: "" },
      { id: "e-new", createdAt: "2026-11-01T00:00:00.000Z", checkin: "", checkout: "" },
    ],
    notificationJobs: [
      { id: "old", bookingId: "old", status: "delivered", attempts: 1, createdAt: "2024-01-05T10:00:00.000Z" },
      { id: "recent", bookingId: "recent", status: "pending", attempts: 0, createdAt: "2026-10-01T10:00:00.000Z" },
    ],
  });
  assert.equal(await dbModule.purgeRequestsBefore(new Date("2024-11-26T00:00:00.000Z")), 2);
  const after = stored();
  assert.deepEqual(
    after.bookings.map(b => b.id),
    ["old-request-future-stay", "recent"],
  );
  assert.deepEqual(
    after.enquiries.map(e => e.id),
    ["e-new"],
  );
  assert.deepEqual(
    after.notificationJobs.map(j => j.id),
    ["recent"],
  );
  assert.equal(await dbModule.purgeRequestsBefore(new Date("2024-11-26T00:00:00.000Z")), 0);

  const deleted = [];
  const retentionModule = months =>
    load("src/lib/retention.ts", {
      "@/lib/db": {
        purgeRequestsBefore: async date => (deleted.push(date.toISOString()), 3),
        purgeDeletedBefore: async () => 0,
        getSettings: async () => ({ retentionMonths: months }),
      },
    });
  const now = new Date("2026-11-26T12:00:00.000Z");
  assert.deepEqual(await retentionModule(0).purgeExpiredRequests(now), {
    configured: false,
    deleted: 0,
    erasedFromDeleted: 0,
  });
  assert.equal(deleted.length, 0);
  assert.deepEqual(await retentionModule(24).purgeExpiredRequests(now), {
    configured: true,
    deleted: 3,
    erasedFromDeleted: 0,
  });
  assert.deepEqual(deleted, ["2024-11-26T12:00:00.000Z"]);
  const { retentionCutoff } = retentionModule(1);
  const cutoff = (now, months) => retentionCutoff(months, new Date(now)).toISOString();
  assert.equal(cutoff("2027-03-31T08:00:00.000Z", 1), "2027-02-28T08:00:00.000Z");
  assert.equal(cutoff("2028-02-29T08:00:00.000Z", 24), "2026-02-28T08:00:00.000Z");
  assert.equal(cutoff("2028-03-31T08:00:00.000Z", 1), "2028-02-29T08:00:00.000Z");
  assert.equal(cutoff("2026-01-15T08:00:00.000Z", 2), "2025-11-15T08:00:00.000Z");
});

test("signing out ends every admin session, including copied tokens", async () => {
  let version = 0,
    cookie;
  const auth = load(
    "src/lib/auth.ts",
    {
      jose,
      "next/headers": { cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }) },
      "@/lib/db": {
        getSessionVersion: async () => version,
        bumpSessionVersion: async () => ++version,
      },
    },
    { process: { env: { JWT_SECRET: "j".repeat(32) } } },
  );
  cookie = await auth.createSession("staff@hotel.in");
  const copied = cookie;
  assert.equal((await auth.verifySession()).authenticated, true);
  const { payload: claims } = await jose.jwtVerify(cookie, new TextEncoder().encode("j".repeat(32)));
  assert.equal(claims.exp - claims.iat, auth.SESSION_SECONDS);
  assert.equal(auth.SESSION_SECONDS, 8 * 60 * 60);
  await auth.endAllSessions();
  cookie = copied;
  assert.equal((await auth.verifySession()).authenticated, false);
  cookie = await auth.createSession("staff@hotel.in");
  assert.equal((await auth.verifySession()).authenticated, true);
});

test("logout only ends sessions for a signed-in admin and reports when it could not", async () => {
  const ended = [];
  let failRevoke = false;
  const logout = authenticated =>
    load("src/app/api/auth/logout/route.ts", {
      "next/server": {
        NextResponse: {
          json: value => {
            const r = Response.json(value);
            r.cookies = { set: (...a) => (r.cookie = a) };
            return r;
          },
        },
      },
      "@/lib/auth": {
        COOKIE_NAME: "admin_session",
        verifySession: async () => ({ authenticated }),
        endAllSessions: async () => {
          if (failRevoke) throw Error("read-only storage");
          ended.push(1);
        },
      },
    });
  const anonymous = await logout(false).POST();
  assert.equal(ended.length, 0);
  assert.equal(anonymous.cookie[2].maxAge, 0);
  assert.deepEqual(await anonymous.json(), { success: true });
  assert.deepEqual(await (await logout(true).POST()).json(), { success: true, revoked: true });
  assert.equal(ended.length, 1);
  failRevoke = true;
  const partial = await logout(true).POST();
  assert.deepEqual(await partial.json(), { success: true, revoked: false });
  assert.equal(partial.cookie[2].maxAge, 0, "this browser is still signed out");
});

test("sign-in works on a new Postgres database before /api/seed has created any tables", async () => {
  const queries = [];
  const sql = strings => {
    const query = strings.join("?");
    queries.push(query);
    if (/\bbookings\b|notification_outbox/.test(query)) throw Error('relation "bookings" does not exist');
    if (/^SELECT value FROM admin_state/.test(query)) return [];
    if (/^INSERT INTO admin_state/.test(query)) return [{ value: "1" }];
    return [];
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  assert.equal(await dbModule.getSessionVersion(), 0);
  assert.equal(await dbModule.bumpSessionVersion(), 1);
  assert.ok(
    queries.every(q => !/bookings|notification_outbox/.test(q)),
    "session storage touches only admin_state",
  );
  assert.match(queries[0], /CREATE TABLE IF NOT EXISTS admin_state/);
});

test("Postgres saves the booking and event in the same transaction", async () => {
  let transaction = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.transaction = async queries => {
    transaction = queries;
    return [[], []];
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  const saved = await dbModule.addBooking({
    ...payload,
    roomsRequested: 2,
    gender: "other",
    country: "",
    city: "",
    amount: 0,
  });
  assert.equal(transaction.length, 2);
  assert.match(transaction[0].query, /INSERT INTO bookings/);
  assert.match(transaction[1].query, /INSERT INTO notification_outbox/);
  assert.equal(transaction[1].values[0], saved.id);
});

test("Postgres marks repeatedly failing notifications failed, requeues them and returns ISO dates", async () => {
  const queries = [];
  const created = new Date("2026-11-20T10:00:00Z");
  const sql = (strings, ...values) => {
    const query = strings.join("?");
    queries.push({ query, values });
    if (/^SELECT \* FROM notification_outbox/.test(query))
      return [{ id: "e1", booking_id: "b1", status: "pending", attempts: 2, created_at: created }];
    if (/RETURNING id/.test(query)) return [{ id: "e1" }];
    return [];
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  assert.equal((await dbModule.getNotificationJobs())[0].createdAt, "2026-11-20T10:00:00.000Z");
  await dbModule.markNotification("e1", false);
  const mark = queries.at(-1);
  assert.match(mark.query, /UPDATE notification_outbox SET status = CASE .*'failed'/);
  assert.deepEqual(mark.values, [false, dbModule.MAX_NOTIFICATION_ATTEMPTS, "e1"]);
  assert.equal(await dbModule.requeueFailedNotifications(), 1);
  assert.match(
    queries.at(-1).query,
    /SET status = 'pending', attempts = 0, last_attempt_at = NULL WHERE status = 'failed'/,
  );
  // Claiming is one statement that skips rows another run holds and only takes due events.
  await dbModule.claimNotificationJobs({ limit: 10, bookingId: "b1" });
  const claim = queries.at(-1);
  assert.match(claim.query, /UPDATE notification_outbox SET last_attempt_at = NOW\(\)/);
  assert.match(claim.query, /FOR UPDATE SKIP LOCKED/);
  assert.match(claim.query, /ORDER BY attempts ASC, created_at ASC/);
  assert.deepEqual(claim.values, ["b1", "b1", false, 5, 5, 10]);
  // Lookups use WHERE clauses instead of reading every request.
  await dbModule.getBookingByIdAndEmail("3F9A12BC", "Guest@Example.com ");
  assert.match(queries.at(-1).query, /WHERE id LIKE \? AND LOWER\(TRIM\(email\)\) = \?/);
  assert.deepEqual(queries.at(-1).values, ["3f9a12bc%", "guest@example.com"]);
  const count = queries.length;
  assert.equal(await dbModule.getBookingByIdAndEmail("3f9a%_bc", "guest@example.com"), null);
  assert.equal(queries.length, count, "wildcards never reach the database");
  await dbModule.getBooking("b1");
  assert.match(queries.at(-1).query, /SELECT \* FROM bookings WHERE id = \?/);
});

test("notifications stay queued when disabled and never call an external endpoint", async () => {
  const notifications = load(
    "src/lib/notifications.ts",
    { "node:crypto": { createHmac }, "@/lib/db": {} },
    {
      process: { env: {} },
      fetch: () => {
        throw Error("Must not send");
      },
    },
  );
  assert.equal(notifications.notificationConfigured(), false);
  assert.equal((await notifications.deliverNotifications()).configured, false);
});

test("notification failures are retryable, signed and use a stable idempotency key", async () => {
  const secret = "test-secret-that-is-at-least-32-characters";
  const calls = [],
    statuses = [];
  const mocks = {
    claimNotificationJobs: async () => [{ id: "event-1", bookingId: "booking-1", status: "pending" }],
    getBooking: async id => ({ ...payload, id, roomType: payload.roomType }),
    markNotification: async (id, ok) => statuses.push(ok),
  };
  const notifications = load(
    "src/lib/notifications.ts",
    { "node:crypto": { createHmac }, "@/lib/db": mocks },
    {
      process: {
        env: {
          NOTIFICATION_WEBHOOK_URL: "https://notifications.example.test/hotel",
          NOTIFICATION_WEBHOOK_SECRET: secret,
        },
      },
      fetch: async (url, options) => {
        calls.push(options);
        return { ok: calls.length > 1 };
      },
    },
  );
  assert.equal((await notifications.deliverNotifications()).delivered, 0);
  assert.equal((await notifications.deliverNotifications()).delivered, 1);
  assert.deepEqual(statuses, [false, true]);
  assert.equal(calls[0].headers["Idempotency-Key"], calls[1].headers["Idempotency-Key"]);
  assert.equal(
    calls[0].headers["X-Hotel-Signature"],
    createHmac("sha256", secret)
      .update(calls[0].headers["X-Hotel-Timestamp"] + "." + calls[0].body)
      .digest("hex"),
  );
  assert.equal(JSON.parse(calls[0].body).request.status, "pending");
});

test("only unambiguous nightly rates produce an estimate", () => {
  assert.equal(dates.nightlyRate("₹3,000/night"), 3000);
  assert.equal(dates.nightlyRate("INR 4500 per night"), 4500);
  assert.equal(dates.nightlyRate("₹3000–4500/night"), null);
  assert.equal(dates.nightlyRate("Rate on request"), null);
  assert.equal(dates.nightlyRate("₹3000/night for 2 adults"), null);
});

test("rooms show single and double rates, and the estimate charges double only for rooms with two guests", () => {
  const deluxe = { rate: "₹5,000/night", doubleRate: "₹5,500/night" };
  assert.equal(dates.rateText(deluxe), "₹5,000 single · ₹5,500 double");
  assert.equal(dates.rateText(deluxe, { single: "सिंगल", double: "डबल" }), "₹5,000 सिंगल · ₹5,500 डबल");
  assert.equal(dates.rateText({ rate: "₹5,500/night" }), "₹5,500/night", "one rate stays as entered");
  assert.equal(dates.rateText({ rate: "₹5,500/night", doubleRate: " " }), "₹5,500/night");
  assert.equal(dates.rateText({ rate: "₹5,500/night", doubleRate: "₹5,500/night" }), "₹5,500/night");
  assert.equal(dates.rateText({ rate: "", doubleRate: "₹7,500 per night" }), "₹7,500 double");
  assert.equal(dates.rateText({ rate: "" }), "", "callers say On request");

  // The guest pages show each rate on its own line, without "/night" (the page says "per night + GST").
  assert.deepEqual(dates.rateParts(deluxe), ["₹5,000 single", "₹5,500 double"]);
  assert.deepEqual(dates.rateParts({ rate: "₹5,500/night" }), ["₹5,500"]);
  assert.deepEqual(dates.rateParts({ rate: "₹5,500 per night", doubleRate: "₹5,500/night" }), ["₹5,500"]);
  assert.deepEqual(dates.rateParts({ rate: "", doubleRate: "₹7,500 per night" }), ["₹7,500 double"]);
  assert.deepEqual(dates.rateParts({ rate: "Rate on request" }), ["Rate on request"], "free text stays as entered");
  assert.deepEqual(dates.rateParts({ rate: " " }), [], "callers say On request");

  const lines = (rooms, guests) => dates.stayRates(deluxe, rooms, guests);
  assert.deepEqual(lines(1, 1), { perNight: 5000, lines: [{ count: 1, rate: 5000, occupancy: "single" }] });
  assert.deepEqual(lines(1, 2), { perNight: 5500, lines: [{ count: 1, rate: 5500, occupancy: "double" }] });
  assert.deepEqual(lines(1, 3).perNight, 5500, "a third guest needs an extra bed, which the hotel quotes");
  assert.deepEqual(lines(2, 3), {
    perNight: 10500,
    lines: [
      { count: 1, rate: 5000, occupancy: "single" },
      { count: 1, rate: 5500, occupancy: "double" },
    ],
  });
  assert.equal(lines(3, 2).perNight, 15000, "fewer guests than rooms: all single");
  assert.equal(lines(2, 4).perNight, 11000);
  // Without a double rate (or one that can't be read) every room is charged the one rate, as before.
  assert.deepEqual(dates.stayRates({ rate: "₹4,000/night" }, 2, 4), {
    perNight: 8000,
    lines: [{ count: 2, rate: 4000 }],
  });
  assert.equal(dates.stayRates({ rate: "₹4,000/night", doubleRate: "ask us" }, 1, 2).perNight, 4000);
  assert.equal(dates.stayRates({ rate: "", doubleRate: "₹7,500/night" }, 1, 1).perNight, 7500);
  assert.equal(dates.stayRates({ rate: "On request" }, 1, 2), null);
});

test("prices only say '+ GST': no GST rate or GST amount anywhere in the guest copy", () => {
  // The hotel's request, 17 December 2026: show the price and "+ GST", never a percentage or a worked-out GST.
  const { REQUEST_COPY } = load("src/lib/request-copy.ts");
  assert.equal(REQUEST_COPY.perNight, "per night + GST");
  assert.equal(REQUEST_COPY.plusGst, "+ GST");
  for (const name of ["roomGstPercent", "roomGstLabel", "roomsGstLabel", "nightlyGst", "ROOM_GST_LIMIT"])
    assert.equal(dates[name], undefined, name + " is gone");
  const guestCopy = [
    REQUEST_COPY.ratesNote,
    REQUEST_COPY.estimateNote,
    ...hotelContent.GUEST_FAQS.map(faq => faq.answer),
    ...Object.values(hotelContent.DEFAULT_SETTINGS).filter(value => typeof value === "string"),
  ];
  for (const text of guestCopy) {
    assert.ok(!/\d\s*%/.test(text), "no percentage: " + text);
    assert.ok(!/including GST|with GST|GST \(/i.test(text), "no GST total: " + text);
  }
});

test("a hall or package's capacity text gives its largest guest count, or none", () => {
  assert.equal(dates.capacityGuests("Up to 300 guests"), 300);
  assert.equal(dates.capacityGuests("150–300 guests"), 300, "a range counts by its top");
  assert.equal(dates.capacityGuests("Up to 1,200 guests"), 1200, "Indian digit grouping");
  assert.equal(dates.capacityGuests("Large gatherings"), null);
  assert.equal(dates.capacityGuests(""), null);
});

test("a hall's page title names it a banquet hall unless its name already says hall", () => {
  assert.equal(hotelContent.hallTitle("Trisul"), "Trisul banquet hall");
  assert.equal(hotelContent.hallTitle("Grand Hall"), "Grand Hall");
  assert.equal(
    hotelContent.hallTitle("Hallmark"),
    "Hallmark banquet hall",
    "only the word hall, not a name containing it",
  );
});

test("special requests are optional, trimmed, capped and persisted with the request", async () => {
  assert.equal((await booking.POST(request(payload))).status, 201);
  assert.equal(records.at(-1).specialRequests, "");
  assert.equal(
    (await booking.POST(request({ ...payload, specialRequests: "  Ground floor, early check-in  " }))).status,
    201,
  );
  assert.equal(records.at(-1).specialRequests, "Ground floor, early check-in");
  assert.equal((await booking.POST(request({ ...payload, specialRequests: "x".repeat(900) }))).status, 201);
  assert.equal(records.at(-1).specialRequests.length, 500);
  assert.equal((await booking.POST(request({ ...payload, specialRequests: { note: "not text" } }))).status, 201);
  assert.equal(records.at(-1).specialRequests, "");
});

test("Postgres stores special requests and staff notifications include them", async () => {
  let transaction = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.transaction = async queries => {
    transaction = queries;
    return [[], []];
  };
  const dbModule = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await dbModule.addBooking({
    ...payload,
    specialRequests: "Cot for an infant",
    couponCode: "EARLY20",
    couponOffer: "Early Bird",
    roomsRequested: 1,
    gender: "other",
    country: "",
    city: "",
    amount: 0,
  });
  assert.match(transaction[0].query, /special_requests/);
  assert.match(transaction[0].query, /coupon_code, coupon_offer/);
  assert.ok(transaction[0].values.includes("Cot for an infant"));
  assert.ok(transaction[0].values.includes("EARLY20") && transaction[0].values.includes("Early Bird"));
  const secret = "test-secret-that-is-at-least-32-characters";
  let body;
  const mocks = {
    claimNotificationJobs: async () => [{ id: "event-2", bookingId: "booking-2", status: "pending" }],
    getBooking: async id => ({
      ...payload,
      id,
      specialRequests: "Cot for an infant",
      couponCode: "EARLY20",
      couponOffer: "Early Bird",
    }),
    markNotification: async () => {},
  };
  const notifications = load(
    "src/lib/notifications.ts",
    { "node:crypto": { createHmac }, "@/lib/db": mocks },
    {
      process: {
        env: {
          NOTIFICATION_WEBHOOK_URL: "https://notifications.example.test/hotel",
          NOTIFICATION_WEBHOOK_SECRET: secret,
        },
      },
      fetch: async (url, options) => {
        body = JSON.parse(options.body);
        return { ok: true };
      },
    },
  );
  await notifications.deliverNotifications();
  assert.equal(body.request.specialRequests, "Cot for an infant");
  assert.equal(body.request.couponCode, "EARLY20");
  assert.equal(body.request.couponOffer, "Early Bird");
});

test("hotel contact links are only built from usable numbers", () => {
  const contact = load("src/lib/contact.ts");
  assert.equal(contact.telHref("+91 98765 43210"), "tel:+919876543210");
  assert.equal(contact.telHref(""), "");
  assert.equal(contact.telHref("to be updated"), "");
  assert.equal(contact.whatsappHref("+91 98765-43210"), "https://wa.me/919876543210");
  assert.equal(
    contact.whatsappHref("+91 98765 43210", "Hello & welcome"),
    "https://wa.me/919876543210?text=Hello%20%26%20welcome",
  );
  assert.equal(contact.whatsappHref("12"), "");
  assert.equal(contact.whatsappHref("96218 50293"), "https://wa.me/919621850293", "a 10-digit local number gets 91");
  assert.equal(contact.whatsappHref("+91 96218 50293"), "https://wa.me/919621850293");
  assert.equal(contact.whatsappHref("919621850293"), "https://wa.me/919621850293");
  assert.equal(contact.whatsappHref("+9621850293"), "https://wa.me/9621850293", "an explicit + is left alone");
  assert.equal(contact.telHref("96218 50293"), "tel:9621850293");

  // A phone is only labelled "calls and WhatsApp" when it is the WhatsApp number, however each is written.
  assert.equal(contact.sameNumber("+91 96218 50293", "919621850293"), true);
  assert.equal(contact.sameNumber("96218 50293", "+91 96218-50293"), true);
  assert.equal(contact.sameNumber("+91 96218 50294", "919621850293"), false);
  assert.equal(contact.sameNumber("", "919621850293"), false);
  assert.equal(contact.sameNumber("12", "12"), false, "too short to be a number");
});

test("each contact number says what it is for, and whether it takes WhatsApp", () => {
  const contact = load("src/lib/contact.ts");
  const { PHONE_PURPOSES } = load("src/lib/config.ts", {}, { process: { env: {} } });
  assert.equal(contact.phoneNote("+91 96218 50293", "919621850293", PHONE_PURPOSES), "Front desk · calls and WhatsApp");
  assert.equal(contact.phoneNote("+91 96218 50294", "919621850293", PHONE_PURPOSES), "Reservations · calls");
  assert.equal(contact.phoneNote("+91 96218 50292", "919621850293", PHONE_PURPOSES), "Reservations · calls");
  // A number with no known purpose (set by an env var) says only how to use it.
  assert.equal(contact.phoneNote("+91 11111 22222", "919621850293", PHONE_PURPOSES), "Calls");
  assert.equal(contact.phoneNote("+91 11111 22222", "911111122222", PHONE_PURPOSES), "Calls and WhatsApp");
  assert.equal(contact.phoneNote("+91 96218 50293", "", PHONE_PURPOSES), "Front desk · calls");
  // The footer labels each number with its purpose alone, matched however the number is written.
  assert.equal(contact.phonePurpose("919621850293", PHONE_PURPOSES), "Front desk");
  assert.equal(contact.phonePurpose("96218-50294", PHONE_PURPOSES), "Reservations");
  assert.equal(contact.phonePurpose("+91 11111 22222", PHONE_PURPOSES), "");
});

test("guests only see known room facts; unknown ones are hidden rather than shown as placeholders", () => {
  const content = load("src/lib/hotel-content.ts");
  assert.deepEqual(content.roomFacts({ size: "", bed: "King bed", occupancy: "", bathroom: "" }), [
    ["Bed configuration", "King bed"],
  ]);
  assert.deepEqual(content.roomFacts(undefined), []);
  assert.deepEqual(
    content.roomFacts({ size: "", bed: "", occupancy: "", bathroom: "", location: "Floor 5", view: "" }),
    [["Location in the hotel", "Floor 5"]],
  );
  for (const value of Object.values(content.DEFAULT_SETTINGS))
    assert.doesNotMatch(String(value), /to be (updated|confirmed)|not yet/i);
});

test("built-in rooms have their own address, real images and no placeholder facts or inclusions", () => {
  const { SITE_CONFIG } = load("src/lib/config.ts");
  const stored = JSON.parse(fs.readFileSync("data/db.json", "utf8")).config.rooms;
  for (const [source, rooms] of [
    ["config.ts", SITE_CONFIG.rooms],
    ["data/db.json", stored],
  ]) {
    assert.equal(new Set(rooms.map(r => r.slug)).size, rooms.length, source + ": slugs are unique");
    for (const room of rooms) {
      const where = source + " " + room.name;
      assert.match(room.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, where + ": slug");
      assert.ok(fs.existsSync("public" + room.image), where + ": image exists");
      for (const key of ["size", "bed", "occupancy", "bathroom", "location", "view"]) {
        assert.equal(typeof room[key], "string", where + ": " + key);
        assert.doesNotMatch(room[key], /to be (updated|confirmed)|tbd/i, where + ": " + key);
      }
      for (const item of [...room.inRoom, ...room.services]) {
        assert.ok(item.trim(), where + " has an empty inclusion");
        assert.doesNotMatch(item, /to be (updated|confirmed)|tbd/i);
      }
      assert.equal(typeof room.tagline, "string", where + ": tagline");
      assert.ok(room.tagline.length <= 80, where + ": tagline fits");
      for (const photo of room.photos) assert.ok(fs.existsSync("public" + photo), where + ": " + photo + " exists");
    }
    const suite = rooms.find(r => r.name === "Suite");
    assert.deepEqual(suite.photos, ["/images/room-suite-lounge.jpeg"], source + ": the Suite shows its sitting area");
    assert.deepEqual(
      rooms.map(r => r.tagline),
      [
        "Quiet comfort for work and rest",
        "Room to sit back and unwind",
        "A living room of your own",
        "Space for everyone together",
      ],
      source + ": taglines",
    );
  }
});

test("room links find the room by address, earlier address, then name", () => {
  const { findRoom } = load("src/lib/hotel-content.ts");
  const rooms = [
    { slug: "deluxe-king", name: "Deluxe King Room", previousSlugs: ["deluxe-room"] },
    { slug: "suite", name: "Suite" },
  ];
  assert.equal(findRoom(rooms, "deluxe-king").name, "Deluxe King Room");
  assert.equal(findRoom(rooms, "deluxe-room").slug, "deluxe-king", "old addresses still resolve");
  assert.equal(findRoom(rooms, "Suite").slug, "suite", "booking links that used the name still work");
  assert.equal(findRoom(rooms, "nope"), undefined);
  assert.equal(findRoom(rooms, ""), undefined);
});

test("admin launch checklist lists every missing guest-facing detail", () => {
  const content = load("src/lib/hotel-content.ts");
  const settings = { ...content.DEFAULT_SETTINGS };
  const empty = { phone: "", whatsapp: "", email: "", address: "", mapEmbedUrl: "" };
  const missing = content.missingLaunchDetails({
    contact: empty,
    settings: { ...settings, checkIn: "", checkOut: "", legalEntity: "" },
    rooms: [{ name: "Suite", sample: true }],
  });
  for (const item of [
    "phone",
    "WhatsApp",
    "email",
    "address",
    "directions",
    "check-in",
    "Suite",
    "legal business name",
  ])
    assert.ok(
      missing.some(m => m.toLowerCase().includes(item.toLowerCase())),
      "missing " + item,
    );
  // Privacy facts the hotel has approved are no longer listed.
  for (const item of ["grievance officer", "how long requests are kept", "last-reviewed date"])
    assert.ok(!missing.some(m => m.toLowerCase().includes(item)), "still listed: " + item);
  const named = content.missingLaunchDetails({
    contact: empty,
    settings: { ...settings, legalEntity: "Ganga Imperial Hospitality Pvt. Ltd." },
    rooms: [],
  });
  assert.ok(!named.some(m => m.toLowerCase().includes("legal business name")));
  const ready = content.missingLaunchDetails({
    contact: {
      phone: "+91 1",
      whatsapp: "+91 1",
      email: "a@b.in",
      address: "Patna",
      mapEmbedUrl: "https://maps.example",
    },
    settings,
    rooms: [],
  });
  assert.ok(!ready.some(m => /phone|whatsapp|email|address|directions/i.test(m)));
  // The hotel's check-in and check-out times ship as defaults, so they are not listed; nor does its legal name.
  assert.ok(!ready.some(m => /check-in/i.test(m)), "the hotel's times are approved");
  assert.ok(!ready.some(m => /legal business name/i.test(m)), "the hotel's legal name is approved");
  // Room facts are checked for the rooms that actually exist, so a room added or renamed in the admin is covered.
  const facts = { size: "28 m²", bed: "King", occupancy: "2", bathroom: "Shower", location: "Floor 2", view: "" };
  const rooms = content.missingLaunchDetails({
    contact: empty,
    settings,
    rooms: [
      { name: "Garden Room", sample: false, ...facts },
      { name: "Complete Room", sample: false, ...facts, view: "City" },
    ],
  });
  assert.ok(rooms.some(m => m.startsWith("Garden Room: view")));
  assert.ok(!rooms.some(m => m.startsWith("Complete Room")));
  assert.ok(!rooms.some(m => /Deluxe Room|Premium Room|Family Room/.test(m)), "no rooms that are not on the site");
});

test("the footer's social icons come only from https addresses set for the hotel", () => {
  const env = {
    NEXT_PUBLIC_HOTEL_INSTAGRAM: " https://www.instagram.com/example/ ",
    NEXT_PUBLIC_HOTEL_FACEBOOK: "facebook.com/example",
    NEXT_PUBLIC_HOTEL_YOUTUBE: "http://youtube.com/@example",
    NEXT_PUBLIC_HOTEL_PINTEREST: "javascript:alert(1)",
  };
  const { SOCIAL_LINKS } = load("src/lib/config.ts", {}, { process: { env } });
  assert.deepEqual(
    SOCIAL_LINKS.map(link => [link.label, link.url]),
    [
      ["Instagram", "https://www.instagram.com/example/"],
      // Not a full https address: left out rather than shown as a broken or unsafe link.
      ["Facebook", ""],
      ["YouTube", ""],
      ["Pinterest", ""],
    ],
  );
  const none = load("src/lib/config.ts", {}, { process: { env: {} } }).SOCIAL_LINKS;
  assert.ok(
    none.every(link => link.url === ""),
    "nothing is shown until the hotel's pages are set",
  );

  // The launch checklist asks for them while none is set; one page is enough, since they are optional.
  const content = load("src/lib/hotel-content.ts");
  const contact = { phone: "1", whatsapp: "1", email: "a@b.in", address: "x", mapEmbedUrl: "https://m" };
  const input = { contact, settings: { ...content.DEFAULT_SETTINGS }, rooms: [] };
  const social = items => items.filter(m => /social media/i.test(m));
  assert.equal(social(content.missingLaunchDetails({ ...input, social: none })).length, 1);
  assert.match(social(content.missingLaunchDetails({ ...input, social: none }))[0], /NEXT_PUBLIC_HOTEL_INSTAGRAM/);
  assert.deepEqual(social(content.missingLaunchDetails({ ...input, social: SOCIAL_LINKS })), []);
  assert.deepEqual(social(content.missingLaunchDetails(input)), [], "not checked when not passed");
});

test("the launch checklist lists sample prices and offers guests can see until staff approve them", () => {
  const content = load("src/lib/hotel-content.ts");
  const contact = { phone: "1", whatsapp: "1", email: "a@b.in", address: "x", mapEmbedUrl: "https://m" };
  const missing = content.missingLaunchDetails({
    contact,
    settings: content.DEFAULT_SETTINGS,
    rooms: [
      { name: "Deluxe Room", sample: false, sampleRate: true },
      { name: "Approved Room", sample: false, sampleRate: false },
    ],
    offers: [
      { title: "Early Bird", active: true, sample: true },
      { title: "Switched off", active: false, sample: true },
      { title: "Real offer", active: true, sample: false },
    ],
    packages: [
      { name: "Gold Package", active: true, sample: true },
      { name: "Hidden Package", active: false, sample: true },
    ],
    dining: [{ name: "Lunch Thali", active: true, sample: true }],
  });
  for (const item of ["Deluxe Room: sample rate", "Early Bird", "Gold Package", "Lunch Thali"])
    assert.ok(
      missing.some(m => m.includes(item)),
      "missing " + item,
    );
  for (const item of ["Approved Room: sample", "Switched off", "Real offer", "Hidden Package"])
    assert.ok(!missing.some(m => m.includes(item)), "listed " + item);
});

test("seeded sample offers ship switched off and every sample price is flagged", () => {
  const seeded = JSON.parse(fs.readFileSync("data/db.json", "utf8"));
  assert.ok(seeded.offers.length > 0);
  for (const o of seeded.offers) {
    assert.equal(o.active, false, o.title + " is switched off");
    assert.equal(o.sample, true, o.title + " is flagged as a sample");
  }
  // A price the hotel has given is real; every other seeded price is still a flagged sample.
  const confirmed = { "Event Catering": "From ₹1,000 per plate" };
  for (const p of [...seeded.banquetPackages, ...seeded.diningOptions]) {
    if (confirmed[p.name]) assert.deepEqual([p.price, p.sample], [confirmed[p.name], false], p.name);
    else assert.equal(p.sample, true, p.name);
  }
  const early = seeded.offers.find(o => o.code === "EARLY20");
  assert.equal(early.minAdvanceDays, 30, "its 30-day condition is checked");
  // The hotel's one rate per room (14 December 2026, + GST), with its own photos. The committed content and the
  // built-in rooms agree.
  const config = load("src/lib/config.ts", {}, {});
  const rates = {
    "Deluxe Room": "₹4,000/night",
    "Premium Room": "₹5,000/night",
    Suite: "₹7,500/night",
    "Family Room": "₹6,000/night",
  };
  for (const rooms of [config.SITE_CONFIG.rooms, seeded.config.rooms]) {
    assert.deepEqual(
      rooms.map(r => r.name),
      Object.keys(rates),
    );
    for (const r of rooms) {
      assert.deepEqual([r.rate, r.doubleRate || ""], [rates[r.name], ""], r.name + " has the hotel's one rate");
      assert.ok(!r.sampleRate && !r.sample, r.name + " has real rates and a real photo");
    }
  }
  assert.deepEqual(config.SITE_CONFIG.rooms.find(r => r.name === "Premium Room").previousSlugs, ["superior-room"]);
});

test("the built-in halls are the hotel's Trisul (300) and Tarang (150), and data/db.json agrees", () => {
  const config = load("src/lib/config.ts", {}, {});
  const seeded = JSON.parse(fs.readFileSync("data/db.json", "utf8"));
  for (const halls of [config.DEFAULT_HALLS, seeded.halls])
    assert.deepEqual(
      halls.map(h => [h.id, h.name, h.slug, h.capacity]),
      [
        ["hall-fourth-floor", "Trisul", "trisul", "Up to 300 guests"],
        ["hall-lower-level", "Tarang", "tarang", "Up to 150 guests"],
      ],
    );
});

test("the restaurant is Triveni and the bar Re-Treat Bar, which is not in the navbar (on /dining)", () => {
  const config = load("src/lib/config.ts", {}, {});
  assert.equal(config.RESTAURANT_NAME, "Triveni");
  assert.equal(config.RESTAURANT_FULL_NAME, "Triveni Multi-Cuisine Restaurant");
  assert.equal(config.DINING_TITLE, "Triveni Multi-Cuisine Restaurant", "the dining page is headed by the full name");
  assert.equal(config.BAR_NAME, "Re-Treat Bar", "spelled as in the hotel's notes");
  const { NAV_LINKS } = load("src/lib/navigation.ts");
  assert.deepEqual(
    NAV_LINKS.map(link => [link.label, link.href]),
    [
      ["Rooms", "/rooms"],
      ["Services", "/#services"],
      ["Dining", "/dining"],
      ["Banquet", "/banquet"],
      ["Contact", "/contact"],
    ],
  );
  assert.equal(hotelContent.DEFAULT_SETTINGS.barHours, "2 pm – 11 pm", "the tariff card's hours, in the house style");
});

test("the contact details default to the tariff card's, with working call and WhatsApp links", () => {
  const { SITE_CONFIG } = load("src/lib/config.ts", {}, { process: { env: {} } });
  const contactLinks = load("src/lib/contact.ts");
  const c = SITE_CONFIG.contact;
  assert.equal(contactLinks.telHref(c.phone), "tel:+919621850293");
  assert.equal(contactLinks.telHref(c.phone2), "tel:+919621850294");
  assert.equal(contactLinks.telHref(c.phone3), "tel:+919621850292", "the third number from the hotel's answers");
  assert.equal(contactLinks.whatsappHref(c.whatsapp), "https://wa.me/919621850293");
  assert.equal(c.email, "reservation.hgi1@gmail.com");
  assert.match(c.address, /Ledhupur, Near Power House, Sarnath, Varanasi, Uttar Pradesh 221007$/);
  assert.match(c.mapEmbedUrl, /Ledhupur\+Sarnath/);
  // A deployment can still override them; an empty variable keeps the default.
  const env = {
    NEXT_PUBLIC_HOTEL_PHONE: "+91 11111 22222",
    NEXT_PUBLIC_HOTEL_PHONE_2: "",
    NEXT_PUBLIC_HOTEL_PHONE_3: "+91 33333 44444",
  };
  const overridden = load("src/lib/config.ts", {}, { process: { env } }).SITE_CONFIG.contact;
  assert.deepEqual(
    [overridden.phone, overridden.phone2, overridden.phone3],
    ["+91 11111 22222", "+91 96218 50294", "+91 33333 44444"],
  );
});

test("Hotel JSON-LD uses only known facts and is safe to embed in a script tag", () => {
  const seo = load("src/lib/seo.ts", {
    "@/lib/reservation": dates,
    "@/lib/config": { ...SEO_CONFIG, HOTEL_TAGLINE: "Grandeur by the Ganges" },
  });
  const rooms = [
    { name: "Deluxe Room", rate: "₹3,000/night", hidden: false },
    { name: "Suite", rate: "₹6,500/night", doubleRate: "₹7,500/night", hidden: false },
    { name: "Hidden double", rate: "₹3,500/night", doubleRate: "₹99,000/night", hidden: true },
    { name: "Hidden", rate: "₹99/night", hidden: true },
    { name: "Family", rate: "On request", hidden: false },
    { name: "Sample", rate: "₹1,000/night", hidden: false, sampleRate: true },
  ];
  const bare = seo.hotelJsonLd({
    rooms,
    contact: { phone: "", whatsapp: "", email: "", address: "", mapEmbedUrl: "" },
    siteUrl: "",
  });
  assert.equal(bare["@type"], "Hotel");
  assert.equal(bare.name, "Hotel Ganga Imperial");
  assert.equal(bare.slogan, "Grandeur by the Ganges");
  assert.equal(bare.telephone, undefined);
  assert.equal(bare.email, undefined);
  assert.equal(bare.address, undefined);
  assert.equal(bare.url, undefined);
  assert.equal(bare.priceRange, "₹3,000–₹7,500 per night");
  assert.equal(bare.checkinTime, undefined);
  assert.equal(bare.checkoutTime, undefined);
  assert.ok(bare.amenityFeature.some(a => a.name === "Banquet halls"));
  const full = seo.hotelJsonLd({
    rooms: [],
    contact: {
      phone: "+91 98765 43210",
      whatsapp: "",
      email: "stay@hotel.in",
      address: "Main Road, Patna",
      mapEmbedUrl: "https://maps.example/x",
    },
    siteUrl: "https://hotel.in",
  });
  assert.equal(full.telephone, "+91 98765 43210");
  assert.equal(full.url, "https://hotel.in");
  assert.equal(full.image, "https://hotel.in/images/image-43.jpeg");
  assert.equal(full.address, "Main Road, Patna");
  assert.equal(full.hasMap, "https://maps.example/x");
  assert.equal(full.priceRange, undefined);
  const timed = seo.hotelJsonLd({
    rooms: [],
    contact: { phone: "", whatsapp: "", email: "", address: "", mapEmbedUrl: "" },
    siteUrl: "",
    times: { checkIn: "12:00", checkOut: "11:00" },
  });
  assert.equal(timed.checkinTime, "12:00");
  assert.equal(timed.checkoutTime, "11:00");
  // Times as staff write them become the 24-hour form schema.org expects; text that isn't a time is left out.
  const written = seo.hotelJsonLd({
    rooms: [],
    contact: { phone: "", whatsapp: "", email: "", address: "", mapEmbedUrl: "" },
    siteUrl: "",
    times: { checkIn: "1:00 pm", checkOut: "Ask at reception" },
  });
  assert.equal(written.checkinTime, "13:00");
  assert.equal(written.checkoutTime, undefined);
  for (const [text, iso] of [
    ["11:00 am", "11:00"],
    ["12:00 noon", "12:00"],
    ["12 noon", "12:00"],
    ["12 am", "00:00"],
    ["2 p.m.", "14:00"],
    ["7.30 AM", "07:30"],
    ["14:00", "14:00"],
    ["13 pm", ""],
    ["25:00", ""],
    ["12", ""],
    ["", ""],
  ])
    assert.equal(seo.isoTime(text), iso, text);
  assert.doesNotMatch(seo.jsonLdScript({ name: "</script><script>alert(1)</script>" }), /<\/script/i);
});

const SEO_CONFIG = {
  HOTEL_TAGLINE: "Grandeur by the Ganges",
  RESTAURANT_NAME: "Triveni",
  RESTAURANT_FULL_NAME: "Triveni Multi-Cuisine Restaurant",
  POSTAL_ADDRESS: {
    streetAddress: "Ledhupur, Near Power House",
    addressLocality: "Sarnath, Varanasi",
    addressRegion: "Uttar Pradesh",
    postalCode: "221007",
    addressCountry: "IN",
  },
  SITE_CONFIG: {
    contact: {
      address: "Hotel Ganga Imperial, Ledhupur, Near Power House, Sarnath, Varanasi, Uttar Pradesh 221007",
    },
  },
};

test("Hotel JSON-LD gives the known address in parts, the rooms with their pages and the restaurant's hours", () => {
  const seo = load("src/lib/seo.ts", { "@/lib/reservation": dates, "@/lib/config": SEO_CONFIG });
  const contact = {
    phone: "",
    email: "",
    address: SEO_CONFIG.SITE_CONFIG.contact.address,
    mapEmbedUrl: "",
  };
  const rooms = [
    { name: "Deluxe Room", slug: "deluxe-room", rate: "₹5,000/night", hidden: false },
    { name: "Hidden Room", slug: "hidden-room", rate: "₹9,000/night", hidden: true },
  ];
  const data = seo.hotelJsonLd({
    rooms,
    contact,
    siteUrl: "https://hotel.in/",
    times: { checkIn: "12:00 noon", checkOut: "11:00 am", restaurant: "6:00 am – 10:30 pm" },
  });
  assert.deepEqual(data.address, { "@type": "PostalAddress", ...SEO_CONFIG.POSTAL_ADDRESS });
  assert.deepEqual(data.containsPlace, [
    { "@type": "HotelRoom", name: "Deluxe Room", url: "https://hotel.in/rooms/deluxe-room" },
  ]);
  assert.deepEqual(data.department, [
    { "@type": "Restaurant", name: "Triveni Multi-Cuisine Restaurant", openingHours: "Mo-Su 06:00-22:30" },
  ]);
  assert.match(data.description, /banquet halls/);
  assert.doesNotMatch(JSON.stringify(data), /Premium/);
  assert.equal(data.aggregateRating, undefined);
  assert.equal(data.starRating, undefined);
  assert.doesNotMatch(JSON.stringify(data), /AggregateRating|starRating/);

  // An address staff set some other way is kept as written; hours that aren't times are left out.
  const other = seo.hotelJsonLd({
    rooms,
    contact: { ...contact, address: "Main Road, Patna" },
    siteUrl: "",
    times: { checkIn: "", checkOut: "", restaurant: "Ask at reception" },
  });
  assert.equal(other.address, "Main Road, Patna");
  assert.deepEqual(other.department, [{ "@type": "Restaurant", name: "Triveni Multi-Cuisine Restaurant" }]);
  // Without the site's address there are no page links, so no room list.
  assert.equal(other.containsPlace, undefined);
});

test("breadcrumb JSON-LD lists the pages above this one, home first, only when the site has an address", () => {
  const seo = load("src/lib/seo.ts", { "@/lib/reservation": dates, "@/lib/config": SEO_CONFIG });
  const items = [
    { name: "Rooms", path: "/rooms" },
    { name: "Deluxe Room", path: "/rooms/deluxe-room" },
  ];
  assert.deepEqual(seo.breadcrumbJsonLd(items, "https://hotel.in/"), {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://hotel.in/" },
      { "@type": "ListItem", position: 2, name: "Rooms", item: "https://hotel.in/rooms" },
      { "@type": "ListItem", position: 3, name: "Deluxe Room", item: "https://hotel.in/rooms/deluxe-room" },
    ],
  });
  assert.equal(seo.breadcrumbJsonLd(items, ""), null);
});

test("login rejects bad credentials, limits repeated failures and sets a secure session cookie", async () => {
  const limiter = load("src/lib/request-limit.ts");
  const env = {
    ADMIN_EMAIL: "staff@hotel.in",
    ADMIN_PASSWORD: "correct horse battery",
    JWT_SECRET: "x".repeat(32),
    NODE_ENV: "production",
  };
  const nextServer = {
    NextResponse: {
      json: (v, o = {}) => {
        const r = Response.json(v, o);
        r.cookies = { set: (...a) => (r.cookie = a) };
        return r;
      },
    },
  };
  const login = load(
    "src/app/api/auth/login/route.ts",
    {
      "node:crypto": nodeCrypto,
      "next/server": nextServer,
      "@/lib/request-limit": limiter,
      "@/lib/auth": {
        createSession: async e => "token-for-" + e,
        getAdminCredentials: () => ({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }),
        COOKIE_NAME: "admin_session",
        SESSION_SECONDS: 8 * 60 * 60,
      },
    },
    { process: { env } },
  );
  const attempt = (body, ip = "9.9.9.9") =>
    login.POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": ip },
        body: JSON.stringify(body),
      }),
    );
  assert.equal((await attempt({ email: "staff@hotel.in" })).status, 400);
  assert.equal((await attempt({ email: "staff@hotel.in", password: "wrong" })).status, 401);
  const ok = await attempt({ email: "STAFF@hotel.in", password: "correct horse battery" });
  assert.equal(ok.status, 200);
  assert.equal(ok.cookie[0], "admin_session");
  assert.equal(ok.cookie[1], "token-for-staff@hotel.in");
  assert.deepEqual(
    {
      httpOnly: ok.cookie[2].httpOnly,
      secure: ok.cookie[2].secure,
      sameSite: ok.cookie[2].sameSite,
      maxAge: ok.cookie[2].maxAge,
    },
    { httpOnly: true, secure: true, sameSite: "lax", maxAge: 8 * 60 * 60 },
  );
  for (let i = 0; i < 10; i++) await attempt({ email: "staff@hotel.in", password: "guess" + i }, "6.6.6.6");
  assert.equal(
    (await attempt({ email: "staff@hotel.in", password: "correct horse battery" }, "6.6.6.6")).status,
    429,
    "attacking address is blocked",
  );
  assert.equal(
    (await attempt({ email: "staff@hotel.in", password: "correct horse battery" }, "7.7.7.7")).status,
    200,
    "staff elsewhere can still sign in",
  );
  env.JWT_SECRET = "short";
  assert.equal(
    (await attempt({ email: "staff@hotel.in", password: "correct horse battery" }, "8.8.8.8")).status,
    503,
    "fails closed without a strong secret",
  );
});

function jsonStore(
  initial,
  builtInRooms = [{ name: "Deluxe Room", text: "", image: "", rate: "", sample: true }],
  { env = {}, file = "/virtual/data/db.json", team = [], halls = [] } = {},
) {
  const files = new Map(initial === undefined ? [] : [[file, JSON.stringify(initial)]]);
  let readOnly = false;
  const fakeFs = {
    readFileSync: p => {
      if (!files.has(p)) throw Object.assign(Error("missing"), { code: "ENOENT" });
      return files.get(p);
    },
    writeFileSync: (p, v) => {
      if (readOnly) throw Object.assign(Error("ro"), { code: "EROFS" });
      files.set(p, v);
    },
    existsSync: p => files.has(p) || p === "/virtual/data",
    mkdirSync: () => {},
    renameSync: (a, b) => {
      files.set(b, files.get(a));
      files.delete(a);
    },
    unlinkSync: p => files.delete(p),
  };
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: fakeFs },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: team, DEFAULT_HALLS: halls, SITE_CONFIG: { rooms: builtInRooms } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
    },
    { process: { env, cwd: () => "/virtual" } },
  );
  return { db, files, setReadOnly: v => (readOnly = v), saved: () => JSON.parse(files.get(file)) };
}

test("the team starts with the default people, in order, and keeps staff changes (JSON store)", async () => {
  const team = [
    {
      id: "team-b",
      name: "Second",
      role: "",
      phone: "",
      image: "",
      active: true,
      position: 2,
      createdAt: "2026-12-01T00:00:00Z",
    },
    {
      id: "team-a",
      name: "First",
      role: "GM",
      phone: "+91 1",
      image: "/images/a.jpeg",
      active: true,
      position: 1,
      createdAt: "2026-12-01T00:00:01Z",
    },
  ];
  // A store from before the team section gets the default team.
  const store = jsonStore({ bookings: [], config: { rooms: [] } }, undefined, { team });
  assert.deepEqual(
    (await store.db.getTeamMembers()).map(m => m.name),
    ["First", "Second"],
    "ordered by position",
  );
  const added = await store.db.addTeamMember({
    name: "Third",
    role: "",
    phone: "",
    image: "",
    active: true,
    position: 0,
  });
  assert.equal((await store.db.getTeamMembers())[0].id, added.id, "order 0 comes first");
  await store.db.deleteTeamMember("team-b");
  await store.db.updateTeamMember("team-a", { active: false });
  const saved = store.saved().teamMembers;
  assert.deepEqual(saved.map(m => m.id).sort(), [added.id, "team-a"].sort(), "a removed person does not come back");
  assert.equal(saved.find(m => m.id === "team-a").active, false);
  // A store that already has a team list (even an empty one) keeps it.
  const emptied = jsonStore({ bookings: [], config: { rooms: [] }, teamMembers: [] }, undefined, { team });
  assert.deepEqual(await emptied.db.getTeamMembers(), []);
});

test("stored team members without a bio or WhatsApp switch read back with the defaults for their id (JSON store)", async () => {
  const team = [
    {
      id: "team-a",
      name: "A",
      role: "",
      phone: "1",
      bio: "Default bio.",
      whatsapp: true,
      image: "",
      active: true,
      position: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ];
  const old = {
    id: "team-a",
    name: "A",
    role: "",
    phone: "1",
    image: "",
    active: true,
    position: 1,
    createdAt: "2026-12-01T00:00:00.000Z",
  };
  const other = { ...old, id: "team-z", createdAt: "2026-12-01T00:00:01.000Z" };
  const kept = { ...old, id: "team-a", bio: "", whatsapp: false, createdAt: "2026-12-01T00:00:02.000Z" };
  const read = async members =>
    await jsonStore({ bookings: [], config: { rooms: [] }, teamMembers: members }, undefined, {
      team,
    }).db.getTeamMembers();
  const [a, z] = await read([old, other]);
  assert.deepEqual([a.bio, a.whatsapp], ["Default bio.", true]);
  assert.deepEqual([z.bio, z.whatsapp], ["", false]);
  const [k] = await read([kept]);
  assert.deepEqual([k.bio, k.whatsapp], ["", false], "a stored value, even empty, is kept");
});

test("the travel partner's founder gives way to the Managing Director once (JSON store)", async () => {
  const md = {
    id: "team-managing-director",
    name: "M",
    role: "Managing Director",
    phone: "3",
    bio: "One.\n\nTwo.",
    whatsapp: false,
    image: "",
    active: true,
    position: 1,
    createdAt: "2026-12-14T00:00:00.000Z",
  };
  const person = (id, extra = {}) => ({
    id,
    name: id,
    role: "",
    phone: "1",
    bio: "",
    whatsapp: false,
    image: "",
    active: true,
    position: 2,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...extra,
  });
  const read = async members =>
    (
      await jsonStore({ bookings: [], config: { rooms: [] }, teamMembers: members }, undefined, {
        team: [person("team-gm"), md],
      }).db.getTeamMembers()
    ).map(m => m.id);
  assert.deepEqual(await read([person("team-founder", { position: 1 }), person("team-gm")]), [
    "team-managing-director",
    "team-gm",
  ]);
  // Already replaced, or edited by staff since: nothing changes, and nobody removed comes back.
  assert.deepEqual(await read([person("team-gm")]), ["team-gm"]);
  const edited = { ...md, name: "Edited" };
  const store = jsonStore(
    { bookings: [], config: { rooms: [] }, teamMembers: [person("team-founder"), edited] },
    undefined,
    {
      team: [md],
    },
  );
  assert.deepEqual(
    (await store.db.getTeamMembers()).map(m => [m.id, m.name]),
    [["team-managing-director", "Edited"]],
  );
});

test("the General Manager's card takes his full name and new number once, keeping what staff set", async () => {
  const gm = {
    id: "team-gm",
    name: "Dinesh Singh Rathore",
    role: "General Manager",
    phone: "+91 72688 95995",
    bio: "",
    whatsapp: false,
    image: "",
    active: true,
    position: 2,
    createdAt: "2026-12-01T00:00:00.000Z",
  };
  const read = async stored =>
    (
      await jsonStore({ bookings: [], config: { rooms: [] }, teamMembers: [stored] }, undefined, {
        team: [gm],
      }).db.getTeamMembers()
    ).map(m => [m.name, m.phone]);
  const updated = [["Dinesh Singh Rathore", "+91 72688 95995"]];
  assert.deepEqual(await read({ ...gm, name: "Dinesh Ji", phone: "+91 6388360881" }), updated);
  assert.deepEqual(await read({ ...gm, name: "Dinesh Ji", phone: "+91 63883 60881" }), updated, "either spacing");
  assert.deepEqual(
    await read({ ...gm, name: "D. S. Rathore", phone: "+91 99999 99999" }),
    [["D. S. Rathore", "+91 99999 99999"]],
    "values staff set stand",
  );
  assert.deepEqual(
    await read({ ...gm, name: "Dinesh Ji", phone: "+91 99999 99999" }),
    [["Dinesh Singh Rathore", "+91 99999 99999"]],
    "field by field",
  );

  // Postgres: the same two changes, each guarded by the old value.
  const queries = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.query = async text => (queries.push(text), []);
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [gm], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.getTeamMembers();
  for (const step of [
    "UPDATE team_members SET name = 'Dinesh Singh Rathore' WHERE id = 'team-gm' AND name = 'Dinesh Ji'",
    "UPDATE team_members SET phone = '+91 72688 95995' WHERE id = 'team-gm' AND regexp_replace(phone, '[^0-9]', '', 'g') = '916388360881'",
  ])
    assert.ok(queries.includes(step), "missing: " + step + "\n" + queries.join("\n"));
});

// Production's content on 18 December 2026, as its public pages and /api/rooms, /api/halls and /api/banquet showed
// it: the rooms, packages, dining options and offers /api/seed stored on 24 October 2026 (the rooms with the photos
// the 28 November upgrade chose), and the halls as first created.
const PRODUCTION_CONTENT = {
  rooms: [
    {
      slug: "deluxe-room",
      previousSlugs: [],
      name: "Deluxe Room",
      text: "A warm, cove-lit room with an upholstered headboard, work desk and city view. Includes AC, Wi-Fi, TV, mini-bar and complimentary breakfast.",
      image: "/images/image-49.jpeg",
      rate: "₹3,000/night",
      doubleRate: "",
      sampleRate: true,
      sample: true,
      hidden: false,
      size: "",
      bed: "",
      occupancy: "",
      bathroom: "",
      location: "",
      view: "",
      inRoom: ["Air conditioning", "Wi-Fi", "Television", "Mini-bar", "Work desk", "City view"],
      services: ["Complimentary breakfast"],
    },
    {
      slug: "premium-room",
      previousSlugs: [],
      name: "Premium Room",
      text: "Extra space, brass accents and a sitting area for a more relaxed stay. Includes all Deluxe amenities plus a lounge area and premium toiletries.",
      image: "/images/image-49.jpeg",
      rate: "₹4,500/night",
      doubleRate: "",
      sampleRate: true,
      sample: true,
      hidden: false,
      size: "",
      bed: "",
      occupancy: "",
      bathroom: "",
      location: "",
      view: "",
      inRoom: ["Air conditioning", "Wi-Fi", "Television", "Mini-bar", "Sitting & lounge area", "Premium toiletries"],
      services: ["Complimentary breakfast"],
    },
    {
      slug: "suite",
      previousSlugs: [],
      name: "Suite",
      text: "A separate living room, king bed and premium bath amenities for longer visits. Includes butler service, welcome drink and late checkout.",
      image: "/images/image-17.jpeg",
      rate: "₹8,000/night",
      doubleRate: "",
      sampleRate: true,
      sample: true,
      hidden: false,
      size: "",
      bed: "",
      occupancy: "",
      bathroom: "",
      location: "",
      view: "",
      inRoom: ["Separate living room", "King bed", "Premium bath amenities"],
      services: ["Butler service", "Welcome drink", "Late checkout"],
    },
    {
      slug: "family-room",
      previousSlugs: [],
      name: "Family Room",
      text: "Twin beds, extra floor space and everything a family needs under one roof. Includes kids welcome kit, extra bedding and family breakfast.",
      image: "/images/image-40.jpeg",
      rate: "₹5,500/night",
      doubleRate: "",
      sampleRate: true,
      sample: true,
      hidden: false,
      size: "",
      bed: "",
      occupancy: "",
      bathroom: "",
      location: "",
      view: "",
      inRoom: ["Twin beds", "Extra floor space", "Extra bedding"],
      services: ["Kids’ welcome kit", "Family breakfast"],
    },
  ],
  halls: [
    {
      id: "hall-fourth-floor",
      createdAt: "2026-12-12T00:00:00.000Z",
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
    },
    {
      id: "hall-lower-level",
      createdAt: "2026-12-12T00:00:00.000Z",
      name: "Lower-level banquet hall",
      slug: "lower-level-hall",
      location: "Lower level",
      capacity: "Up to 150 guests",
      area: "",
      description:
        "A smaller hall on the lower level for receptions, meetings and family functions of up to 150 guests.",
      idealFor: ["Weddings", "Receptions", "Corporate events", "Family functions"],
      seating: [],
      features: ["In-house catering", "AV equipment", "Dedicated event coordination"],
      image: "/images/image-48.jpeg",
      sample: true,
      active: true,
      position: 2,
    },
  ],
  banquetPackages: [
    {
      id: "banq-001",
      createdAt: "2026-10-24T10:46:19.735Z",
      name: "Silver Package",
      description:
        "Ideal for small gatherings and birthday parties. Includes basic hall decoration, sound system and standard catering.",
      capacity: "Up to 100 guests",
      price: "₹75,000",
      includes: ["Hall rental", "Basic decoration", "Sound system", "Standard catering", "Valet parking"],
      active: true,
      sample: true,
    },
    {
      id: "banq-002",
      createdAt: "2026-10-24T10:46:19.735Z",
      name: "Gold Package",
      description:
        "Perfect for wedding receptions and corporate events. Includes premium decoration, DJ, catering and photography.",
      capacity: "Up to 200 guests",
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
      active: true,
      sample: true,
    },
    {
      id: "banq-003",
      createdAt: "2026-10-24T10:46:19.735Z",
      name: "Platinum Package",
      description:
        "The complete celebration experience. Everything in Gold plus luxury flower decoration, videography, live music and bridal suite.",
      capacity: "Up to 300 guests",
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
      active: true,
      sample: true,
    },
  ],
  diningOptions: [
    {
      id: "din-001",
      name: "Breakfast Buffet",
      description:
        "A rich spread of Indian and continental options including fresh juices, eggs, parathas, cereals and more.",
      price: "₹500/person",
      category: "breakfast",
      active: true,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
    {
      id: "din-002",
      name: "Lunch Thali",
      description: "Traditional North Indian thali with dal, paneer, seasonal vegetables, rice, roti and dessert.",
      price: "₹600/person",
      category: "lunch",
      active: true,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
    {
      id: "din-003",
      name: "Dinner - A La Carte",
      description:
        "Evening dining with seasonal menus, local specialties and international cuisine in a candle-lit restaurant.",
      price: "₹800–1,500/person",
      category: "dinner",
      active: true,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
    {
      id: "din-004",
      name: "Room Service",
      description: "Full menu delivered to your room 24 hours a day. Order anything from snacks to full meals.",
      price: "₹300–1,200",
      category: "room-service",
      active: true,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
    {
      id: "din-005",
      name: "Event Catering",
      description:
        "Custom catering packages for banquet events, weddings and private parties. Veg and non-veg menus available.",
      price: "₹800/plate onwards",
      category: "event-catering",
      active: true,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
  ],
  offers: [
    {
      id: "offer-001",
      title: "Early Bird Discount",
      description: "Book 30 days in advance and get 20% off on all room types.",
      discount: "20%",
      code: "EARLY20",
      validFrom: "2026-10-01",
      validTo: "2027-03-31",
      active: true,
      minAdvanceDays: 30,
      minNights: 0,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
    {
      id: "offer-002",
      title: "Weekend Getaway",
      description: "Special weekend rates - stay Friday to Sunday and save.",
      discount: "15%",
      code: "WEEKEND15",
      validFrom: "2026-11-01",
      validTo: "2027-02-28",
      active: true,
      minAdvanceDays: 0,
      minNights: 2,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
    {
      id: "offer-003",
      title: "Honeymoon Package",
      description: "Suite with complimentary spa, breakfast and room decoration.",
      discount: "Complimentary extras",
      code: "HONEYMOON",
      validFrom: "2026-10-01",
      validTo: "2027-12-31",
      active: false,
      minAdvanceDays: 0,
      minNights: 0,
      sample: true,
      createdAt: "2026-10-24T10:46:19.735Z",
    },
  ],
};
const SEEDED_MD_BIO = [
  "Shubham Gupta, Managing Director of Hotel Ganga Imperial, brings a vision of refined hospitality, exceptional guest experiences, and contemporary luxury. With an academic background in Chartered Accountancy, he combines financial insight, strategic thinking, and a detail-oriented approach to business management.",
  "His vision is to establish Hotel Ganga Imperial as a distinguished hospitality destination in Varanasi, where timeless Indian traditions meet modern elegance. Under his leadership, the hotel is committed to delivering personalized service, superior comfort, and memorable experiences to every guest.",
  "Driven by a commitment to excellence, innovation, and guest satisfaction, Shubham Gupta aims to create a hospitality experience that reflects the cultural richness of Varanasi while embracing the standards of modern luxury.",
  "His philosophy: “Excellence in every detail, warmth in every welcome, and an unforgettable experience in every stay.”",
].join("\n\n");
const builtInContent = () => load("src/lib/config.ts", {}, { process: { env: {} } });
/** A JSON store holding production's content (after `edit`), with the real built-in content. */
function productionStore(edit = () => {}) {
  const config = builtInContent();
  const content = structuredClone(PRODUCTION_CONTENT);
  const initial = {
    bookings: [],
    config: { rooms: content.rooms },
    halls: content.halls,
    banquetPackages: content.banquetPackages,
    diningOptions: content.diningOptions,
    offers: content.offers,
    teamMembers: config.DEFAULT_TEAM.map(m => ({
      ...m,
      bio: m.id === "team-managing-director" ? SEEDED_MD_BIO : m.bio,
    })),
  };
  edit(initial);
  return jsonStore(initial, config.SITE_CONFIG.rooms, { team: config.DEFAULT_TEAM, halls: config.DEFAULT_HALLS }).db;
}
/** The named fields of each item, ordered by id. */
const fieldsOf = (list, keys) =>
  [...list].sort((a, b) => a.id.localeCompare(b.id)).map(x => Object.fromEntries(keys.map(k => [k, x[k]])));

test("a store still holding production's first content takes today's content (18 December 2026)", async () => {
  const today = JSON.parse(fs.readFileSync("data/db.json", "utf8"));
  const db = productionStore();
  const ROOM = ["name", "text", "image", "rate", "doubleRate", "sample", "sampleRate", "inRoom", "services"];
  assert.deepEqual(fieldsOf(await db.getRooms(), ROOM), fieldsOf(today.config.rooms, ROOM));
  assert.deepEqual(
    (await db.getRooms()).find(r => r.name === "Premium Room").previousSlugs,
    ["superior-room"],
    "/rooms/superior-room reaches it, as it does from the built-in rooms",
  );
  const HALL = [
    "name",
    "slug",
    "location",
    "capacity",
    "area",
    "description",
    "idealFor",
    "features",
    "image",
    "sample",
  ];
  assert.deepEqual(fieldsOf(await db.getHalls(), HALL), fieldsOf(today.halls, HALL));
  const PACKAGE = ["name", "description", "capacity", "price", "includes", "active", "sample"];
  assert.deepEqual(fieldsOf(await db.getBanquetPackages(), PACKAGE), fieldsOf(today.banquetPackages, PACKAGE));
  const DISH = ["name", "description", "price", "category", "active", "sample"];
  assert.deepEqual(fieldsOf(await db.getDiningOptions(), DISH), fieldsOf(today.diningOptions, DISH));
  const OFFER = ["title", "description", "discount", "code", "validFrom", "validTo", "active", "sample"];
  assert.deepEqual(fieldsOf(await db.getOffers(), OFFER), fieldsOf(today.offers, OFFER));
  assert.deepEqual(fieldsOf(await db.getTeamMembers(), ["bio"]), fieldsOf(today.teamMembers, ["bio"]));
});

test("the 18 December update keeps whatever staff changed, field by field", async () => {
  const db = productionStore(store => {
    const room = name => store.config.rooms.find(r => r.name === name);
    room("Deluxe Room").rate = "₹4,200/night";
    room("Suite").image = "/images/lobby.jpeg";
    store.halls.push({ ...store.halls[1], id: "hall-staff", name: "TRISUL", slug: "trisul", position: 3 });
    store.offers.find(o => o.id === "offer-001").sample = false;
    store.diningOptions.find(d => d.id === "din-005").price = "₹900 per plate";
    store.banquetPackages.find(p => p.id === "banq-001").price = "₹80,000";
  });
  const rooms = await db.getRooms();
  const deluxe = rooms.find(r => r.name === "Deluxe Room");
  assert.deepEqual(
    [deluxe.rate, deluxe.sampleRate, deluxe.image, deluxe.sample],
    ["₹4,200/night", true, "/images/room-deluxe.jpeg", false],
    "a rate staff set stays as it is, flagged until they untick it",
  );
  const suite = rooms.find(r => r.name === "Suite");
  assert.deepEqual(
    [suite.image, suite.sample, suite.rate, suite.sampleRate],
    ["/images/lobby.jpeg", true, "₹7,500/night", false],
    "a photo staff chose keeps its representative-photo flag",
  );
  const halls = await db.getHalls();
  const fourth = halls.find(h => h.id === "hall-fourth-floor");
  assert.deepEqual(
    [fourth.name, fourth.slug, fourth.description],
    [
      "Fourth-floor banquet hall",
      "fourth-floor-hall",
      "Our larger hall, suited to weddings, receptions and other large gatherings.",
    ],
    "a name or address another hall has is not taken",
  );
  assert.deepEqual(
    halls.filter(h => h.id !== "hall-fourth-floor").map(h => [h.name, h.slug]),
    [
      ["Tarang", "tarang"],
      ["TRISUL", "trisul"],
    ],
  );
  const offers = await db.getOffers();
  assert.equal(offers.find(o => o.id === "offer-001").active, true, "an offer staff approved stays on");
  assert.equal(offers.find(o => o.id === "offer-002").active, false, "a sample offer is switched off");
  const catering = (await db.getDiningOptions()).find(d => d.id === "din-005");
  assert.deepEqual([catering.price, catering.sample], ["₹900 per plate", true]);
  const silver = (await db.getBanquetPackages()).find(p => p.id === "banq-001");
  assert.deepEqual(
    [silver.price, silver.description],
    ["₹80,000", "Suited to birthday parties and smaller family gatherings."],
  );
});

test("a store that took the hall name Trang on 18 December takes the hotel's spelling, Tarang (21 December 2026)", async () => {
  const smaller = edit => async () => {
    const db = productionStore(store => {
      const hall = store.halls.find(h => h.id === "hall-lower-level");
      Object.assign(hall, { name: "Trang", slug: "trang" });
      edit(hall, store);
    });
    const hall = (await db.getHalls()).find(h => h.id === "hall-lower-level");
    return [hall.name, hall.slug];
  };
  assert.deepEqual(await smaller(() => {})(), ["Tarang", "tarang"]);
  assert.deepEqual(
    await smaller(hall => (hall.name = "Tarang Hall"))(),
    ["Tarang Hall", "tarang"],
    "a name staff gave it stays; its misspelled address still moves (the old one redirects)",
  );
  assert.deepEqual(
    await smaller((hall, store) =>
      store.halls.push({ ...hall, id: "hall-staff", name: "TARANG", slug: "tarang", position: 3 }),
    )(),
    ["Trang", "trang"],
    "a name or address another hall has is not taken",
  );
});

test("Postgres makes the 18 December update with one statement per field, each guarded by the old value", async () => {
  const queries = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.query = async text => (queries.push(text), []);
  const config = builtInContent();
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": config,
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  for (const read of ["getRooms", "getHalls", "getBanquetPackages", "getDiningOptions", "getOffers", "getTeamMembers"])
    await db[read]();
  const text = value => "'" + value.replaceAll("'", "''") + "'";
  const md = config.DEFAULT_TEAM.find(m => m.id === "team-managing-director");
  const steps = [
    "UPDATE rooms SET image = '/images/room-deluxe.jpeg' WHERE name = 'Deluxe Room' AND image = '/images/image-49.jpeg'",
    "UPDATE rooms SET rate = '₹4,000/night' WHERE name = 'Deluxe Room' AND rate = '₹3,000/night'",
    "UPDATE rooms SET sample = false WHERE name = 'Deluxe Room' AND sample = true AND image = '/images/room-deluxe.jpeg'",
    "UPDATE rooms SET sample_rate = false WHERE name = 'Deluxe Room' AND sample_rate = true AND rate = '₹4,000/night'",
    `UPDATE rooms SET in_room = '["Air conditioning","Wi-Fi","Television","Work desk"]' WHERE name = 'Deluxe Room' AND in_room = '["Air conditioning","Wi-Fi","Television","Mini-bar","Work desk","City view"]'`,
    `UPDATE rooms SET previous_slugs = '["superior-room"]' WHERE name = 'Premium Room' AND previous_slugs = '[]'`,
    "UPDATE banquet_halls SET name = 'Trisul' WHERE id = 'hall-fourth-floor' AND name = 'Fourth-floor banquet hall' AND NOT EXISTS (SELECT 1 FROM banquet_halls WHERE lower(name) = lower('Trisul'))",
    "UPDATE banquet_halls SET slug = 'trisul' WHERE id = 'hall-fourth-floor' AND slug = 'fourth-floor-hall' AND NOT EXISTS (SELECT 1 FROM banquet_halls WHERE lower(slug) = lower('trisul'))",
    "UPDATE banquet_packages SET price = '' WHERE id = 'banq-001' AND price = '₹75,000'",
    "UPDATE dining_options SET sample = false WHERE id = 'din-005' AND sample = true AND price = 'From ₹1,000 per plate'",
    "UPDATE offers SET active = false WHERE id = 'offer-001' AND active = true AND sample = true",
    `UPDATE team_members SET bio = ${text(md.bio)} WHERE id = 'team-managing-director' AND bio = ${text(SEEDED_MD_BIO)}`,
    // 21 December 2026: from the 18 December spelling, "Trang", to the hotel's, "Tarang".
    "UPDATE banquet_halls SET name = 'Tarang' WHERE id = 'hall-lower-level' AND name = 'Trang' AND NOT EXISTS (SELECT 1 FROM banquet_halls WHERE lower(name) = lower('Tarang'))",
    "UPDATE banquet_halls SET slug = 'tarang' WHERE id = 'hall-lower-level' AND slug = 'trang' AND NOT EXISTS (SELECT 1 FROM banquet_halls WHERE lower(slug) = lower('tarang'))",
  ];
  for (const step of steps) assert.ok(queries.includes(step), "missing: " + step + "\n" + queries.join("\n"));
  // After the setup that adds the columns they change.
  const at = q => queries.indexOf(q);
  assert.ok(at(steps[0]) > at("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS sample_rate BOOLEAN"));
  assert.ok(at(steps[8]) > at("ALTER TABLE banquet_packages ALTER COLUMN sample SET DEFAULT false"));
  // Every change names the value it replaces, so nothing staff set is overwritten.
  const updates = queries.filter(q =>
    /^UPDATE (rooms|banquet_halls|banquet_packages|dining_options|offers) SET (?!sample = \(|min_|sample_rate = \(\()/.test(
      q,
    ),
  );
  assert.ok(updates.length >= 40, "the update covers every changed field: " + updates.length);
  for (const q of updates) assert.match(q, / WHERE (name|id) = '[^']+' AND \w+ = /, q);
});

test("Postgres adds the team bio and WhatsApp columns, filling the defaults once", async () => {
  const queries = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.query = async text => (queries.push(text), []);
  const team = [
    {
      id: "team-x",
      name: "X",
      role: "",
      phone: "+91 1",
      bio: "It's X.",
      whatsapp: true,
      image: "",
      active: true,
      position: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
    {
      id: "team-y",
      name: "Y",
      role: "",
      phone: "+91 2",
      bio: "",
      whatsapp: false,
      image: "",
      active: true,
      position: 2,
      createdAt: "2026-12-01T00:00:01.000Z",
    },
    {
      id: "team-managing-director",
      name: "M",
      role: "Managing Director",
      phone: "+91 3",
      bio: "It's M.\n\nTwo.",
      whatsapp: false,
      image: "/images/m.jpeg",
      active: true,
      position: 1,
      createdAt: "2026-12-14T00:00:00.000Z",
    },
  ];
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: team, DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.getTeamMembers();
  const at = text => queries.indexOf(text);
  const steps = [
    "ALTER TABLE team_members ADD COLUMN IF NOT EXISTS bio TEXT",
    "UPDATE team_members SET bio = CASE id WHEN 'team-x' THEN 'It''s X.' WHEN 'team-y' THEN '' WHEN 'team-managing-director' THEN 'It''s M.\n\nTwo.' ELSE '' END WHERE bio IS NULL",
    "ALTER TABLE team_members ALTER COLUMN bio SET DEFAULT ''",
    "ALTER TABLE team_members ADD COLUMN IF NOT EXISTS whatsapp BOOLEAN",
    "UPDATE team_members SET whatsapp = CASE id WHEN 'team-x' THEN true WHEN 'team-y' THEN false WHEN 'team-managing-director' THEN false ELSE false END WHERE whatsapp IS NULL",
    "ALTER TABLE team_members ALTER COLUMN whatsapp SET DEFAULT false",
    // The Managing Director first seeded here belongs to the travel site only.
    "DELETE FROM team_members WHERE id = 'team-md'",
    // The hotel's own Managing Director replaces the travel partner's founder, once: only while that card is stored.
    "INSERT INTO team_members (id, name, role, phone, bio, whatsapp, image, active, sort_order, created_at) SELECT 'team-managing-director', 'M', 'Managing Director', '+91 3', 'It''s M.\n\nTwo.', false, '/images/m.jpeg', true, 1, '2026-12-14T00:00:00.000Z'::timestamptz WHERE EXISTS (SELECT 1 FROM team_members WHERE id = 'team-founder') ON CONFLICT (id) DO NOTHING",
    "DELETE FROM team_members WHERE id = 'team-founder'",
  ];
  // Only the Managing Director is added this way: the rest of the default team is never brought back.
  assert.equal(queries.filter(q => q.startsWith("INSERT INTO team_members (id, name, role, phone, bio")).length, 1);
  for (const step of steps) assert.ok(at(step) >= 0, "missing: " + step + "\n" + queries.join("\n"));
  assert.deepEqual(
    steps.map(at),
    [...steps.map(at)].sort((a, b) => a - b),
    "in order",
  );
});

test("team members are validated: optional photo from /images/, order 0–99", () => {
  const ok = validation.parseInput(validation.TEAM_SCHEMA, { name: "Dinesh Singh Rathore" });
  assert.deepEqual(ok.data, {
    name: "Dinesh Singh Rathore",
    role: "",
    phone: "",
    bio: "",
    whatsapp: false,
    image: "",
    active: true,
    position: 0,
  });
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", bio: "x".repeat(1500) }).ok, true);
  const long = validation.parseInput(validation.TEAM_SCHEMA, { name: "A", bio: "x".repeat(1501) });
  assert.equal(long.ok, false);
  assert.equal(long.error, "The “About” text must be 1500 characters or fewer.");
  // Paragraphs (a blank line between them) are kept as typed.
  assert.equal(
    validation.parseInput(validation.TEAM_SCHEMA, { name: "A", bio: " One.\n\nTwo. " }).data.bio,
    "One.\n\nTwo.",
  );
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", whatsapp: "yes" }).ok, false);
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", whatsapp: true }).data.whatsapp, true);
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", image: "/images/team-gm.jpeg" }).ok, true);
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", image: "https://x.test/a.jpg" }).ok, false);
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", position: 100 }).ok, false);
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { role: "GM" }).ok, false, "a name is required");
  assert.equal(validation.parseInput(validation.TEAM_SCHEMA, { name: "A", unknown: 1 }).ok, false);
  // Rooms still need a photo.
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "Suite", image: "" }).ok, false);
});

test("validation messages name each field as the dashboard's form labels it, never by its key", () => {
  const parse = (schema, body, partial = false) => validation.parseInput(validation[schema], body, { partial }).error;
  assert.equal(
    parse("SETTINGS_SCHEMA", { privacyContactEmail: "not-an-email" }, true),
    "Privacy email must be an email address, for example name@example.com.",
  );
  assert.equal(
    parse("ROOM_SCHEMA", { name: "Suite", text: "x".repeat(601) }),
    "Description must be 600 characters or fewer.",
  );
  assert.equal(parse("REVIEW_SCHEMA", { name: "A", text: "x".repeat(801) }), "Review must be 800 characters or fewer.");
  assert.equal(parse("TEAM_SCHEMA", { role: "GM" }), "Name is required.");
  assert.equal(
    parse("ROOM_SCHEMA", { name: "Suite", image: "photo.jpg" }),
    "Photo path must be a photo in /images/, for example /images/image-49.jpeg.",
  );
  assert.equal(parse("OFFER_SCHEMA", { minNights: 31 }, true), "Minimum nights must be a whole number from 0 to 30.");
});

test("Postgres creates the team table with the default team only when it does not exist yet", async () => {
  const queries = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.query = async text => (queries.push(text), []);
  const team = [
    {
      id: "team-x",
      name: "Fran O'Neil",
      role: "GM",
      phone: "+91 1",
      image: "",
      active: true,
      position: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ];
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: team, DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.getTeamMembers();
  const setup = queries.find(q => q.includes("team_members"));
  assert.match(setup, /IF to_regclass\('team_members'\) IS NULL THEN\s+CREATE TABLE team_members/);
  assert.ok(
    setup.includes("('team-x', 'Fran O''Neil', 'GM', '+91 1', '', true, 1, '2026-12-01T00:00:00.000Z')"),
    setup,
  );
  assert.ok(queries.includes("SELECT * FROM team_members ORDER BY created_at ASC"));
});

const hall = (id, name, slug, position, extra = {}) => ({
  id,
  name,
  slug,
  location: "Fourth floor",
  capacity: "Up to 300 guests",
  area: "",
  description: "",
  idealFor: ["Weddings"],
  seating: [],
  features: ["In-house catering"],
  image: "/images/image-48.jpeg",
  sample: true,
  active: true,
  position,
  createdAt: "2026-12-12T00:00:00.000Z",
  ...extra,
});
const hallInput = (name, slug = "") => ({
  name,
  slug,
  location: "",
  capacity: "",
  area: "",
  description: "",
  idealFor: [],
  seating: [],
  features: [],
  image: "/images/image-48.jpeg",
  sample: false,
  active: true,
  position: 0,
});

test("halls start with the default halls, keep staff changes and are ordered by position (JSON store)", async () => {
  const halls = [hall("hall-b", "Second", "second", 2), hall("hall-a", "First", "first", 1)];
  const store = jsonStore({ bookings: [], config: { rooms: [] } }, undefined, { halls });
  assert.deepEqual(
    (await store.db.getHalls()).map(h => h.name),
    ["First", "Second"],
  );
  await store.db.deleteHall("hall-b");
  await store.db.updateHall("hall-a", { active: false });
  assert.deepEqual(
    store.saved().halls.map(h => h.id),
    ["hall-a"],
    "a deleted hall does not come back",
  );
  assert.equal(await store.db.getHallBySlug("first"), null, "inactive halls have no public page");
  await store.db.updateHall("hall-a", { active: true });
  assert.equal((await store.db.getHallBySlug("first")).id, "hall-a");
  assert.equal(await store.db.getHallBySlug("missing"), null);
  const emptied = jsonStore({ bookings: [], config: { rooms: [] }, halls: [] }, undefined, { halls });
  assert.deepEqual(await emptied.db.getHalls(), [], "an existing (even empty) list is kept");
});

test("a hall's address comes from its name, is unique, and a blank one on edit keeps the current address", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] }, halls: [] });
  const grand = await store.db.addHall(hallInput("Grand Hall"));
  assert.equal(grand.slug, "grand-hall");
  await assert.rejects(
    store.db.addHall(hallInput("Another", "grand-hall")),
    e =>
      e.name === "HallSlugTakenError" &&
      e.message === "The address “/banquet/halls/grand-hall” is already used by “Grand Hall”. Choose a different one.",
  );
  const small = await store.db.addHall(hallInput("Small Hall", "small"));
  await assert.rejects(store.db.updateHall(small.id, { slug: "grand-hall" }), e => e.name === "HallSlugTakenError");
  assert.equal((await store.db.updateHall(small.id, { slug: "" })).slug, "small", "blank keeps the address");
  assert.equal((await store.db.updateHall(grand.id, { slug: "grand-hall", name: "Grand" })).slug, "grand-hall");
  // A name with no letters or digits cannot make an address: refused, nothing saved.
  const before = store.saved().halls.length;
  await assert.rejects(
    store.db.addHall(hallInput("!!!", "")),
    e => e.name === "HallSlugTakenError" && /letters or numbers/.test(e.message),
  );
  assert.equal(store.saved().halls.length, before);
  const renamed = await store.db.updateHall(grand.id, { name: "!!!", slug: "" });
  assert.equal(renamed.slug, "grand-hall", "renaming keeps the current address");
});

test("two halls cannot share a name (case and spacing ignored), on adding or editing", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] }, halls: [] });
  const grand = await store.db.addHall(hallInput("Grand Hall", "grand"));
  await assert.rejects(
    store.db.addHall(hallInput(" grand  HALL ", "other")),
    e => e.name === "HallSlugTakenError" && /already called/.test(e.message),
  );
  const small = await store.db.addHall(hallInput("Small Hall", "small"));
  await assert.rejects(store.db.updateHall(small.id, { name: "GRAND hall" }), e => /already called/.test(e.message));
  assert.equal(
    (await store.db.updateHall(grand.id, { name: "Grand Hall" })).name,
    "Grand Hall",
    "its own name is fine",
  );
  await assert.rejects(
    store.db.addHall(hallInput("Grand Hall", "")),
    e => e.message === "Another hall is already called “Grand Hall”. Choose a different name.",
  );
  assert.equal(store.saved().halls.length, 2);
});

test("halls are validated, and an address clash reaches staff as 409", async () => {
  const ok = validation.parseInput(validation.HALL_SCHEMA, { name: "Hall", slug: " Fourth Floor! " });
  assert.deepEqual(ok.data, {
    name: "Hall",
    slug: "fourth-floor",
    location: "",
    capacity: "",
    area: "",
    description: "",
    idealFor: [],
    seating: [],
    features: [],
    image: "/images/image-48.jpeg",
    sample: true,
    active: true,
    position: 0,
  });
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { slug: "x" }).ok, false, "a name is required");
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { name: "H", description: "x".repeat(801) }).ok, false);
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { name: "H", idealFor: Array(13).fill("a") }).ok, false);
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { name: "H", features: Array(20).fill("a") }).ok, true);
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { name: "H", position: 100 }).ok, false);
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { name: "H", image: "" }).ok, false);
  assert.equal(validation.parseInput(validation.HALL_SCHEMA, { name: "H", unknown: 1 }).ok, false);
  const halls = adminRoute(
    "halls",
    {
      addHall: async d => {
        throw new HallSlugTakenError(`The address "/banquet/halls/${d.slug}" is already used.`);
      },
    },
    true,
  );
  const res = await halls.POST(jsonRequest("POST", { name: "Copy", slug: "grand-hall" }));
  assert.equal(res.status, 409);
  assert.match((await res.json()).error, /already used/);
  const blank = adminRoute(
    "halls",
    {
      addHall: async () => {
        throw new HallSlugTakenError("Give this hall a web address that contains letters or numbers.");
      },
    },
    true,
  );
  const refused = await blank.POST(jsonRequest("POST", { name: "!!!", slug: "" }));
  assert.equal(refused.status, 409);
  assert.match((await refused.json()).error, /letters or numbers/);
});

test("Postgres creates the halls table with the default halls only when it does not exist yet", async () => {
  const queries = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.query = async text => (queries.push(text), []);
  const halls = [hall("hall-x", "Fran's Hall", "frans-hall", 1, { idealFor: ["Weddings", "Receptions"] })];
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: halls, SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.getHalls();
  const setup = queries.find(q => q.includes("banquet_halls") && q.includes("CREATE TABLE"));
  assert.match(setup, /IF to_regclass\('banquet_halls'\) IS NULL THEN\s+CREATE TABLE banquet_halls/);
  assert.ok(setup.includes("'hall-x', 'Fran''s Hall', 'frans-hall'"), setup);
  assert.ok(setup.includes(`'["Weddings","Receptions"]'`), setup);
  assert.ok(queries.includes("SELECT * FROM banquet_halls ORDER BY created_at ASC"));
});

test("the launch checklist lists an active hall with a representative photo, not an inactive one", () => {
  const base = {
    contact: { phone: "1", whatsapp: "1", email: "a@b.in", address: "x", mapEmbedUrl: "x" },
    settings: { ...hotelContent.DEFAULT_SETTINGS },
    rooms: [],
  };
  const items = hotelContent
    .launchChecklist({
      ...base,
      halls: [
        { name: "Fourth floor", active: true, sample: true },
        { name: "Hidden", active: false, sample: true },
        { name: "Real photo", active: true, sample: false },
      ],
    })
    .filter(i => i.key === "hallPhoto");
  assert.deepEqual(items, [{ group: "content", key: "hallPhoto", name: "Fourth floor" }]);
});

test("HOTEL_DB_FILE points local storage at another file, so end-to-end tests never touch data/db.json", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } }, undefined, {
    env: { HOTEL_DB_FILE: "e2e/db.json" },
    file: "/virtual/e2e/db.json",
  });
  await store.db.addOffer({ title: "E2E", description: "", discount: "", validFrom: "", validTo: "", active: true });
  assert.equal(store.saved().offers[0].title, "E2E");
  assert.equal(store.files.has("/virtual/data/db.json"), false);
});

test("rooms are addressed by stable id, not list position", async () => {
  const store = jsonStore({
    bookings: [],
    config: {
      rooms: [
        { name: "Deluxe Room", text: "", image: "", rate: "", sample: true },
        { name: "Suite", text: "", image: "", rate: "", sample: true },
      ],
    },
  });
  assert.deepEqual(
    (await store.db.getRooms()).map(r => r.id),
    ["deluxe-room", "suite"],
  );
  const added = await store.db.addRoom({
    name: "Suite",
    text: "",
    image: "/images/a.jpeg",
    rate: "",
    sample: false,
    hidden: false,
  });
  assert.equal(added.id, "suite-2", "duplicate names still get unique ids");
  assert.equal(await store.db.deleteRoom("deluxe-room"), true);
  const updated = await store.db.updateRoom("suite-2", { rate: "9000", id: "hijack", bogus: 1 });
  assert.equal(updated.rate, "9000");
  assert.equal(updated.id, "suite-2");
  assert.equal(updated.bogus, undefined);
  assert.equal(
    (await store.db.getRooms()).find(r => r.id === "suite").rate,
    "",
    "the other Suite is untouched although a delete shifted positions",
  );
  assert.equal(await store.db.updateRoom("nope", { rate: "x" }), null);
});

test("renaming a room keeps its address; changing the address keeps the old one as a redirect", async () => {
  const store = jsonStore({
    bookings: [],
    config: {
      rooms: [
        {
          id: "deluxe-room",
          slug: "deluxe-room",
          name: "Deluxe Room",
          text: "",
          image: "",
          rate: "",
          sample: false,
          inRoom: ["Wi-Fi"],
          services: [],
        },
        {
          id: "suite",
          slug: "suite",
          name: "Suite",
          text: "",
          image: "",
          rate: "",
          sample: false,
          inRoom: [],
          services: [],
        },
      ],
    },
  });
  const renamed = await store.db.updateRoom("deluxe-room", { name: "Deluxe King Room", slug: "" });
  assert.equal(renamed.slug, "deluxe-room", "a rename (and a blank address field) keeps the address");
  assert.deepEqual(renamed.inRoom, ["Wi-Fi"], "content stays with the room, not its name");
  const moved = await store.db.updateRoom("deluxe-room", { slug: "deluxe-king" });
  assert.equal(moved.slug, "deluxe-king");
  assert.deepEqual(moved.previousSlugs, ["deluxe-room"]);
  const back = await store.db.updateRoom("deluxe-room", { slug: "deluxe-room" });
  assert.deepEqual(back.previousSlugs, ["deluxe-king"], "the live address is never also an old one");
  await assert.rejects(
    () => store.db.updateRoom("suite", { slug: "deluxe-room" }),
    e => e.name === "RoomAddressTakenError",
  );
  await assert.rejects(
    () => store.db.addRoom({ name: "Another Suite", slug: "suite", text: "", image: "", rate: "", sample: false }),
    e => e.name === "RoomAddressTakenError",
  );
  const added = await store.db.addRoom({ name: "Suite", text: "", image: "", rate: "", sample: false });
  assert.equal(added.slug, "suite-2", "a blank address is made from the name and kept unique");
  assert.deepEqual([added.inRoom, added.services, added.view], [[], [], ""]);
  assert.equal(store.saved().config.rooms.find(r => r.id === "suite").slug, "suite", "other rooms untouched");
});

test("rooms saved before rooms had addresses keep their URL, inclusions and photo", async () => {
  const store = jsonStore(
    {
      bookings: [],
      config: {
        rooms: [
          { name: "Family Room", text: "", image: "/images/image-17.jpeg", rate: "", sample: true },
          { name: "Garden Room", text: "", image: "/images/garden.jpeg", rate: "", sample: false },
        ],
      },
    },
    [{ name: "Family Room", inRoom: ["Twin beds"], services: ["Family breakfast"] }],
  );
  const [family, garden] = await store.db.getRooms();
  assert.equal(family.slug, "family-room", "same address as before");
  assert.deepEqual([family.inRoom, family.services], [["Twin beds"], ["Family breakfast"]]);
  assert.equal(family.image, "/images/image-40.jpeg", "the picture guests were shown");
  assert.equal(family.size, "");
  assert.equal(garden.slug, "garden-room");
  assert.deepEqual(garden.inRoom, []);
  assert.equal(garden.image, "/images/garden.jpeg", "real photos are left alone");
});

test("an older Superior Room gets the inclusions of the built-in room it became (Premium Room)", async () => {
  const store = jsonStore(
    { bookings: [], config: { rooms: [{ name: "Superior Room", text: "", image: "", rate: "", sample: false }] } },
    [{ name: "Premium Room", previousSlugs: ["superior-room"], inRoom: ["Sitting & lounge area"], services: ["Tea"] }],
  );
  const [premium] = await store.db.getRooms();
  assert.equal(premium.name, "Superior Room", "a stored room keeps its name until staff change it");
  assert.equal(premium.slug, "superior-room");
  assert.deepEqual([premium.inRoom, premium.services], [["Sitting & lounge area"], ["Tea"]]);
  assert.equal(premium.doubleRate, "", "rooms stored before double rates have none");
});

test("rooms keep an optional tagline and extra photos in the JSON store", async () => {
  const store = jsonStore({
    bookings: [],
    config: { rooms: [{ name: "Suite", text: "", image: "", rate: "", sample: false, inRoom: [] }] },
  });
  const [suite] = await store.db.getRooms();
  assert.deepEqual([suite.tagline, suite.photos], ["", []], "older rooms read back with empty defaults");
  const saved = await store.db.updateRoom(suite.id, {
    tagline: "A living room of your own",
    photos: ["/images/room-suite-lounge.jpeg"],
  });
  assert.deepEqual([saved.tagline, saved.photos], ["A living room of your own", ["/images/room-suite-lounge.jpeg"]]);
  assert.deepEqual(store.saved().config.rooms[0].photos, ["/images/room-suite-lounge.jpeg"]);
  const added = await store.db.addRoom({ name: "Garden Room", text: "", image: "", rate: "", sample: false });
  assert.deepEqual([added.tagline, added.photos], ["", []], "a new room starts with none");
});

test("Postgres adds the tagline and photos columns and stores photos as JSON", async () => {
  const queries = [];
  const row = { idx: 1, name: "Suite", slug: "suite", in_room: "[]", sample: false, image: "/images/a.jpeg" };
  const sql = async () => [];
  sql.query = async (text, params = []) => {
    queries.push({ text, params });
    if (text.startsWith("SELECT * FROM rooms ORDER BY idx"))
      return [{ ...row, tagline: "x", photos: '["/images/b.jpeg"]' }];
    if (text.startsWith("SELECT * FROM rooms WHERE idx")) return [row];
    if (text.startsWith("UPDATE rooms SET tagline")) return [{ ...row, tagline: params[0], photos: params[1] }];
    return [];
  };
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  const [suite] = await db.getRooms();
  assert.deepEqual([suite.tagline, suite.photos], ["x", ["/images/b.jpeg"]]);
  const texts = queries.map(q => q.text);
  assert.ok(texts.includes("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS tagline TEXT DEFAULT ''"), "tagline column");
  assert.ok(texts.includes("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS photos TEXT DEFAULT '[]'"), "photos column");
  const saved = await db.updateRoom("1", { tagline: "y", photos: ["/images/a.jpeg"] });
  assert.deepEqual(queries.at(-1).params, ["y", '["/images/a.jpeg"]', 1], "photos are stored as JSON");
  assert.deepEqual([saved.tagline, saved.photos], ["y", ["/images/a.jpeg"]]);
});

test("room photos must be site photos, at most eight; a tagline is one short line", () => {
  const check = body => validation.parseInput(validation.ROOM_SCHEMA, { name: "Suite", ...body });
  assert.deepEqual(check({}).data.photos, [], "none by default");
  assert.equal(check({}).data.tagline, "");
  assert.deepEqual(
    check({ photos: ["/images/room-suite-lounge.jpeg", "/images/room-suite-lounge.jpeg"] }).data.photos,
    ["/images/room-suite-lounge.jpeg"],
    "a photo picked twice shows once",
  );
  assert.equal(check({ photos: ["https://example.com/x.jpg"] }).ok, false);
  assert.equal(check({ photos: "/images/a.jpeg" }).ok, false, "a list, not one path");
  assert.equal(check({ photos: Array.from({ length: 9 }, (_, i) => `/images/p${i}.jpeg`) }).ok, false);
  assert.equal(check({ tagline: "x".repeat(81) }).ok, false);
  assert.equal(check({ tagline: " A living room of your own " }).data.tagline, "A living room of your own");
});

test("room addresses are validated and normalised; conflicts reach staff as 409", async () => {
  const ok = validation.parseInput(validation.ROOM_SCHEMA, { name: "Deluxe", slug: " Deluxe King Room! " });
  assert.equal(ok.data.slug, "deluxe-king-room");
  assert.deepEqual([ok.data.inRoom, ok.data.services, ok.data.view], [[], [], ""]);
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "Deluxe", slug: "!!!" }).ok, false);
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "D" }).data.slug, "", "blank means automatic");
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "D", previousSlugs: ["x"] }).ok, false);
  const rooms = adminRoute(
    "rooms",
    {
      updateRoom: async (_, d) => {
        throw new RoomAddressTakenError(`The web address "${d.slug}" is already used by another room.`);
      },
    },
    true,
  );
  const res = await rooms.PATCH(jsonRequest("PATCH", { id: "1", slug: "suite" }));
  assert.equal(res.status, 409);
  assert.match((await res.json()).error, /already used/);
});

test("Postgres gives older rooms an address and their inclusions once, then keeps addresses unique", async () => {
  const queries = [];
  const rows = [
    { idx: 1, name: "Suite", slug: null, in_room: null, sample: true, image: "/images/image-16.jpeg" },
    { idx: 2, name: "Garden Room", slug: "garden-room", in_room: "[]", sample: false, image: "/images/g.jpeg" },
  ];
  const sql = async () => [];
  sql.query = async (text, params = []) => {
    queries.push({ text, params });
    if (text.startsWith("SELECT * FROM rooms ORDER BY idx")) return rows;
    if (text.startsWith("SELECT slug FROM rooms")) return rows.map(r => ({ slug: r.slug ?? "suite" }));
    if (text.startsWith("INSERT INTO rooms")) return [{ idx: 3, ...Object.fromEntries(params.map((p, i) => [i, p])) }];
    return [];
  };
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": {
        DEFAULT_TEAM: [],
        DEFAULT_HALLS: [],
        SITE_CONFIG: { rooms: [{ name: "Suite", inRoom: ["King bed"], services: ["Butler service"] }] },
      },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.getRooms();
  // The one-time room upgrade of each older row (slug, inclusions, photo), not the sample_rate backfill or the
  // 18 December content update (guarded by name and old value).
  const upgrades = queries.filter(q => /^UPDATE rooms SET .* WHERE idx = \$\d+$/.test(q.text));
  const upgrade = upgrades[0];
  assert.match(
    upgrade.text,
    /^UPDATE rooms SET slug = \$1, in_room = \$2, services = \$3, image = \$4 WHERE idx = \$5$/,
  );
  assert.deepEqual(upgrade.params, ["suite", '["King bed"]', '["Butler service"]', "/images/image-17.jpeg", 1]);
  assert.equal(upgrades.length, 1, "current rows are left alone");
  assert.ok(queries.some(q => /CREATE UNIQUE INDEX IF NOT EXISTS rooms_slug_key ON rooms \(slug\)/.test(q.text)));
  const before = queries.length;
  await db.getRooms();
  assert.ok(!queries.slice(before).some(q => /ALTER TABLE/.test(q.text)), "set-up runs once per process");
  await assert.rejects(
    () => db.addRoom({ name: "x", slug: "garden-room", text: "", image: "", rate: "", sample: false }),
    e => e.name === "RoomAddressTakenError",
  );
  await db.addRoom({
    name: "Garden Room",
    text: "",
    image: "/images/g.jpeg",
    rate: "",
    sample: false,
    inRoom: ["Wi-Fi"],
  });
  const insert = queries.at(-1);
  assert.match(insert.text, /^INSERT INTO rooms \(.*\) VALUES \(\$1, .*\) RETURNING \*$/);
  for (const column of ["slug", "in_room", "services", "room_view"])
    assert.match(insert.text, new RegExp(`\\b${column}\\b`));
  assert.ok(insert.params.includes("garden-room-2"), "automatic address avoids the one in use");
  assert.ok(insert.params.includes('["Wi-Fi"]'), "lists are stored as JSON");
});

test("JSON collections store only declared fields and order like Postgres", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  const first = await store.db.addOffer({
    title: "A",
    description: "",
    discount: "",
    validFrom: "",
    validTo: "",
    active: true,
    stray: "x",
  });
  await new Promise(r => setTimeout(r, 5));
  await store.db.addOffer({ title: "B", description: "", discount: "", validFrom: "", validTo: "", active: true });
  assert.deepEqual(
    (await store.db.getOffers()).map(o => o.title),
    ["B", "A"],
    "offers newest first, as in Postgres",
  );
  assert.equal(store.saved().offers[0].stray, undefined);
  await store.db.updateOffer(first.id, { createdAt: "forged", active: false });
  const saved = store.saved().offers.find(o => o.id === first.id);
  assert.equal(saved.active, false);
  assert.notEqual(saved.createdAt, "forged");
});

test("read-only storage (e.g. Vercel without DATABASE_URL) serves defaults and refuses writes cleanly", async () => {
  const store = jsonStore(undefined);
  store.setReadOnly(true);
  assert.deepEqual(
    (await store.db.getRooms()).map(r => r.name),
    ["Deluxe Room"],
    "reads fall back to built-in content",
  );
  await assert.rejects(
    () =>
      store.db.addBooking({
        name: "Guest",
        mobile: "+919999999999",
        email: "",
        city: "",
        country: "",
        gender: "other",
        roomType: "Deluxe Room",
        checkin: future,
        checkout: futureOut,
        guests: 2,
        amount: 0,
      }),
    e => e.name === "StorageUnavailableError",
  );
});

test("Postgres collections use parameterised statements for only the changed columns", async () => {
  const queries = [];
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.transaction = async () => [[], []];
  sql.query = async (text, params = []) => {
    queries.push({ text, params });
    return [{ id: "o1", title: "T", valid_from: "", valid_to: "", active: false, created_at: "2099-01-01" }];
  };
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  const item = await db.updateOffer("o1", { active: false, title: undefined, injected: "x" });
  assert.equal(queries.at(-1).text, "UPDATE offers SET active = $1 WHERE id = $2 RETURNING *");
  assert.deepEqual(queries.at(-1).params, [false, "o1"]);
  assert.equal(item.validFrom, "");
  assert.equal(item.active, false);
  await db.addBanquetPackage({
    name: "Gold",
    description: "",
    capacity: "",
    price: "",
    includes: ["DJ"],
    active: true,
  });
  assert.match(
    queries.at(-1).text,
    /^INSERT INTO banquet_packages \(id, name, description, capacity, price, includes, active, created_at\) VALUES \(\$1, \$2, \$3, \$4, \$5, \$6, \$7, \$8\)$/,
  );
  assert.equal(queries.at(-1).params[5], '["DJ"]');
  assert.equal(await db.deleteRoom("not-a-number"), false, "non-numeric room ids never reach SQL");
});

test("honeypot submissions look successful to the bot but save and notify nothing", async () => {
  const before = records.length;
  const result = await booking.POST(request({ ...payload, website: "https://spam.example" }));
  assert.equal(result.status, 201);
  const body = await result.json();
  assert.equal(body.success, true);
  assert.match(body.reference, /^[0-9a-f-]{36}$/);
  assert.equal(records.length, before);
  assert.equal((await booking.POST(request({ ...payload, website: "" }))).status, 201);
  assert.equal(records.length, before + 1);
});

test("scheduled notification retry requires a strong cron secret", async () => {
  const runs = [];
  const cronRoute = secret => {
    const env = secret === undefined ? {} : { CRON_SECRET: secret };
    const { scheduledJobsConfigured } = load(
      "src/lib/notifications.ts",
      { "node:crypto": { createHmac }, "@/lib/db": {} },
      { process: { env } },
    );
    return load(
      "src/app/api/cron/notifications/route.ts",
      {
        "node:crypto": nodeCrypto,
        "next/server": response,
        "@/lib/notifications": {
          scheduledJobsConfigured,
          deliverNotifications: async () => (runs.push(1), { configured: true, delivered: 1 }),
        },
        "@/lib/retention": { purgeExpiredRequests: async () => ({ configured: false, deleted: 0 }) },
      },
      { process: { env } },
    );
  };
  const call = (route, authorization) =>
    route.GET(
      new Request("http://localhost/api/cron/notifications", { headers: authorization ? { authorization } : {} }),
    );
  const strong = "s".repeat(32);
  assert.equal((await call(cronRoute(undefined), "Bearer ")).status, 401);
  assert.equal((await call(cronRoute("short"), "Bearer short")).status, 401);
  assert.equal((await call(cronRoute(strong))).status, 401);
  assert.equal((await call(cronRoute(strong), "Bearer wrong")).status, 401);
  assert.equal(runs.length, 0);
  const ok = await call(cronRoute(strong), "Bearer " + strong);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), {
    notifications: { configured: true, delivered: 1 },
    retention: { configured: false, deleted: 0 },
  });
  assert.equal(runs.length, 1);
});

test("coupon codes match active, in-date offers case-insensitively and read a percentage from the badge", () => {
  const offers = [
    {
      title: "A",
      discount: "Save 15% off",
      code: "Weekend15",
      validFrom: "2026-01-01",
      validTo: "2026-12-31",
      active: true,
    },
    { title: "B", discount: "Free breakfast", code: "BFAST", validFrom: "", validTo: "", active: true },
    { title: "C", discount: "20%", code: "OFF", validFrom: "", validTo: "", active: false },
  ];
  assert.equal(dates.findCoupon(offers, " weekend15 ", "2026-06-01")?.title, "A");
  assert.equal(dates.findCoupon(offers, "WEEKEND15", "2027-01-01"), null, "expired");
  assert.equal(dates.findCoupon(offers, "OFF", "2026-06-01"), null, "inactive");
  assert.equal(dates.findCoupon(offers, "", "2026-06-01"), null, "empty code never matches an offer without one");
  assert.equal(dates.couponPercent(offers[0]), 15);
  assert.equal(dates.couponPercent(offers[1]), 0);
});

test("a valid coupon is recorded on the request; an invalid one is rejected before saving", async () => {
  const before = records.length;
  const bad = await booking.POST(request({ ...payload, couponCode: "OLD10" }));
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).field, "couponCode", "the form can point the guest at the code field");
  assert.equal(records.length, before);
  const ok = await booking.POST(request({ ...payload, couponCode: "early20", specialRequests: "Quiet room" }));
  assert.equal(ok.status, 201);
  assert.deepEqual((await ok.json()).coupon, { code: "EARLY20", title: "Early Bird", percent: 20 });
  assert.equal(records.at(-1).specialRequests, "Quiet room", "the guest's note is kept as written");
  assert.equal(records.at(-1).couponCode, "EARLY20");
  assert.equal(records.at(-1).couponOffer, "Early Bird");
  await booking.POST(request({ ...payload, couponCode: "EARLY20", specialRequests: "x".repeat(500) }));
  assert.equal(records.at(-1).specialRequests.length, 500, "a code never pushes the note past its limit");
  await booking.POST(request({ ...payload }));
  assert.equal(records.at(-1).couponCode, "", "no code, nothing recorded");
});

test("request tracking needs reference and email, and never returns contact details", async () => {
  const lookups = [];
  const track = load("src/app/api/track/route.ts", {
    "@/lib/json-body": jsonBody,
    "next/server": response,
    "@/lib/db": {
      StorageUnavailableError: class extends Error {},
      getBookingByIdAndEmail: async (ref, email) => {
        lookups.push([ref, email]);
        return ref === "3f9a12bc" && email === "a@b.in"
          ? {
              id: "3f9a12bc-0000",
              name: "G",
              mobile: "+91999",
              email: "a@b.in",
              roomType: "Deluxe Room",
              roomsRequested: 1,
              checkin: future,
              checkout: "",
              guests: 2,
              bookingStatus: "pending",
              createdAt: "x",
            }
          : null;
      },
    },
    "@/lib/request-limit": { allowRequest: () => true, clientKey: () => "test" },
    "@/lib/reservation": dates,
  });
  const post = b => track.POST(new Request("http://localhost/api/track", { method: "POST", body: JSON.stringify(b) }));
  assert.equal((await post({ reference: "3f9a", email: "a@b.in" })).status, 400);
  assert.equal((await post({ reference: "3f9a12bc", email: "x@b.in" })).status, 404);
  const found = await (await post({ reference: "3f9a12bc", email: "a@b.in" })).json();
  assert.equal(found.reference, "3F9A12BC");
  for (const key of ["name", "mobile", "email", "id"]) assert.ok(!(key in found), key + " must not be returned");
});

test("request tracking names the choice as the guest saw it and says what kind of request it is", async () => {
  let stored = {};
  const track = load("src/app/api/track/route.ts", {
    "@/lib/json-body": jsonBody,
    "next/server": response,
    "@/lib/db": {
      StorageUnavailableError: class extends Error {},
      getBookingByIdAndEmail: async () => ({
        id: "3f9a12bc-0000",
        email: "a@b.in",
        checkin: future,
        checkout: "",
        guests: 2,
        bookingStatus: "pending",
        createdAt: "x",
        ...stored,
      }),
    },
    "@/lib/request-limit": { allowRequest: () => true, clientKey: () => "test" },
    "@/lib/reservation": dates,
  });
  const lookup = async booking => {
    stored = booking;
    const res = await track.POST(
      new Request("http://localhost/api/track", {
        method: "POST",
        body: JSON.stringify({ reference: "3f9a12bc", email: "a@b.in" }),
      }),
    );
    const body = await res.json();
    return [body.roomType, body.kind];
  };
  assert.deepEqual(await lookup({ roomType: "Deluxe Room", roomsRequested: 2 }), ["Deluxe Room", "room"]);
  assert.deepEqual(await lookup({ roomType: "Any room type", roomsRequested: 1 }), ["Any room type", "room"]);
  assert.deepEqual(await lookup({ roomType: "Banquet - Gold Package", roomsRequested: 0 }), ["Gold Package", "event"]);
  assert.deepEqual(await lookup({ roomType: "Banquet hall - Fourth-floor banquet hall", roomsRequested: 0 }), [
    "Fourth-floor banquet hall",
    "event",
  ]);
  assert.deepEqual(await lookup({ roomType: "Banquet hall", roomsRequested: 0 }), ["Banquet hall", "event"]);
  assert.deepEqual(await lookup({ roomType: "Dining enquiry", roomsRequested: 0 }), ["Dining enquiry", "dining"]);
  // A stay saved before roomsRequested existed is still a room stay.
  assert.deepEqual(await lookup({ roomType: "Suite" }), ["Suite", "room"]);
});

test("stay rules are shared: rooms, events, dining, counts and dates", () => {
  const rooms = [
    { id: "deluxe-room", name: "Deluxe Room", hidden: false },
    { id: "closed", name: "Closed Room", hidden: true },
  ];
  const packages = [
    { name: "Gold", active: true },
    { name: "Old", active: false },
  ];
  const stay = { checkin: future, checkout: futureOut, guests: 2 };
  const ok = dates.resolveStay(
    { ...stay, roomId: "deluxe-room", roomType: "Renamed", roomsRequested: 2 },
    rooms,
    packages,
  );
  assert.deepEqual(ok.stay, {
    roomType: "Deluxe Room",
    roomId: "deluxe-room",
    roomsRequested: 2,
    checkin: future,
    checkout: futureOut,
    guests: 2,
    event: false,
  });
  const unknown = "The room, hall or package you chose is no longer offered. Please refresh the page and choose again.";
  assert.equal(dates.resolveStay({ ...stay, roomId: "closed" }, rooms, packages).error, unknown);
  assert.equal(dates.resolveStay({ ...stay, roomType: "Banquet - Old" }, rooms, packages).error, unknown);
  assert.equal(
    dates.resolveStay({ ...stay, roomId: "deluxe-room", roomsRequested: 11 }, rooms, packages).error,
    "Please choose between 1 and 10 rooms.",
  );
  const event = dates.resolveStay({ roomType: "Banquet - Gold", checkin: future, guests: 250 }, rooms, packages);
  assert.equal(event.stay.event, true);
  assert.equal(event.stay.roomsRequested, 0);
  assert.equal(
    dates.resolveStay({ roomType: "Dining enquiry", checkin: future, guests: 4 }, rooms, packages).stay.event,
    false,
  );
  assert.ok(dates.resolveStay({ ...stay, roomId: "deluxe-room", guests: 25 }, rooms, packages).error);
  assert.ok(dates.resolveStay({ roomId: "deluxe-room", checkin: future, guests: 2 }, rooms, packages).error);
  assert.equal(dates.contactError({ name: "", mobile: "+919999999999", email: "" }), "Please enter your full name.");
  assert.equal(dates.contactError({ name: "A", mobile: "123", email: "" }), dates.phoneError("123"));
  assert.equal(
    dates.contactError({ name: "A", mobile: "+919999999999", email: "nope" }),
    "Please enter a valid email address, or leave this blank.",
  );
  assert.equal(dates.contactError({ name: "A", mobile: "+919999999999", email: "" }), "");
  assert.equal(dates.contactError({ name: "   ", mobile: "+919999999999", email: "" }), "Please enter your full name.");
  assert.equal(
    dates.contactError({ name: "A", mobile: "+91 98765 43210", email: "a@b" }),
    "Please enter a valid email address, or leave this blank.",
  );
});

test("'Any room type' is a room stay with no particular room: 1–10 rooms, a check-out, the room guest limit", () => {
  const rooms = [
    { id: "deluxe-room", name: "Deluxe Room", hidden: false },
    { id: "closed", name: "Closed Room", hidden: true },
  ];
  const stay = { checkin: future, checkout: futureOut, guests: 3, roomType: dates.ANY_ROOM };
  assert.equal(dates.ANY_ROOM, "Any room type");
  assert.deepEqual(dates.resolveStay({ ...stay, roomsRequested: 2 }, rooms, []).stay, {
    roomType: "Any room type",
    roomsRequested: 2,
    checkin: future,
    checkout: futureOut,
    guests: 3,
    event: false,
  });
  // A stray id for a hidden room doesn't attach it.
  assert.equal(dates.resolveStay({ ...stay, roomId: "closed" }, rooms, []).stay.roomId, undefined);
  for (const roomsRequested of [0, 11, 1.5])
    assert.equal(
      dates.resolveStay({ ...stay, roomsRequested }, rooms, []).error,
      "Please choose between 1 and 10 rooms.",
      String(roomsRequested),
    );
  assert.equal(dates.resolveStay({ ...stay, checkout: undefined }, rooms, []).error, "Please choose a check-out date.");
  assert.equal(dates.resolveStay({ ...stay, guests: 21 }, rooms, []).error, "Please enter between 1 and 20 guests.");
});

test("a link's dates and party size fill in /book only when they are usable", () => {
  const today = "2026-12-13";
  const fill = search => dates.prefillFromLink(search, today);
  const none = { checkin: "", checkout: "", guests: null, rooms: null };
  assert.deepEqual(fill("?checkin=2026-12-20&checkout=2026-12-22&guests=3&rooms=2"), {
    checkin: "2026-12-20",
    checkout: "2026-12-22",
    guests: 3,
    rooms: 2,
  });
  assert.deepEqual(fill(""), none);
  // The home dates bar sends empty dates when the guest only picked a party size.
  assert.deepEqual(fill("?checkin=&checkout=&guests=3"), { ...none, guests: 3 });
  // Check-out defaults to the next day: missing, not after check-in, or beyond the longest stay.
  const nextDay = { ...none, checkin: "2026-12-20", checkout: "2026-12-21" };
  assert.deepEqual(fill("checkin=2026-12-20"), nextDay);
  assert.deepEqual(fill("checkin=2026-12-20&checkout=2026-12-20"), nextDay);
  assert.deepEqual(fill("checkin=2026-12-20&checkout=2026-12-19"), nextDay);
  assert.deepEqual(fill("checkin=2026-12-20&checkout=2027-03-21"), nextDay, "91 nights");
  assert.deepEqual(fill("checkin=2026-12-20&checkout=2027-03-20"), { ...nextDay, checkout: "2027-03-20" }, "90 nights");
  assert.deepEqual(fill("checkin=2026-12-13&checkout=2026-12-14"), {
    ...none,
    checkin: "2026-12-13",
    checkout: "2026-12-14",
  });
  // Unusable arrivals are dropped, and a check-out without one with them.
  for (const bad of ["2026-12-12", "2020-01-01", "20-12-2026", "2026-02-30", "2028-12-12x", "2028-12-13"])
    assert.deepEqual(fill("checkin=" + bad + "&checkout=2026-12-25"), none, bad);
  assert.deepEqual(fill("checkin=2028-12-12"), { ...none, checkin: "2028-12-12", checkout: "2028-12-13" }, "730 days");
  assert.deepEqual(fill("checkout=2026-12-25"), none);
  // Party size: whole numbers in the form's ranges only.
  for (const guests of ["0", "21", "2.5", "abc", "-1", ""]) assert.equal(fill("guests=" + guests).guests, null, guests);
  assert.equal(fill("guests=20").guests, 20);
  for (const rooms of ["0", "11", "1.5"]) assert.equal(fill("rooms=" + rooms).rooms, null, rooms);
  assert.equal(fill("rooms=10").rooms, 10);
});

test("emailError accepts blank or a dotted address and flags the rest", () => {
  const message = "Please enter a valid email address, or leave this blank.";
  assert.equal(dates.emailError("a@b"), message);
  assert.equal(dates.emailError(""), "");
  assert.equal(dates.emailError(undefined), "");
  assert.equal(dates.emailError("guest@example.com"), "");
});

test("staff bookings are saved with their status and source and queue no notification", async () => {
  const staffBooking = { ...payload, roomsRequested: 1, gender: "other", country: "", city: "Pune", amount: 0 };
  const files = new Map([["/virtual/data/db.json", JSON.stringify({ bookings: [], config: { rooms: [] } })]]);
  const fakeFs = {
    readFileSync: p => files.get(p),
    writeFileSync: (p, v) => files.set(p, v),
    existsSync: p => files.has(p) || p === "/virtual/data",
    mkdirSync: () => {},
    renameSync: (a, b) => {
      files.set(b, files.get(a));
      files.delete(a);
    },
    unlinkSync: p => files.delete(p),
  };
  const local = load(
    "src/lib/db.ts",
    {
      fs: { default: fakeFs },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
    },
    { process: { env: {}, cwd: () => "/virtual" } },
  );
  const saved = await local.addBooking(staffBooking, { status: "confirmed", source: "staff", notify: false });
  const stored = JSON.parse(files.get("/virtual/data/db.json"));
  assert.equal(saved.bookingStatus, "confirmed");
  assert.equal(stored.bookings[0].source, "staff");
  assert.equal(stored.bookings[0].bookingStatus, "confirmed");
  assert.deepEqual(stored.notificationJobs ?? [], []);

  const queries = [];
  const sql = (strings, ...values) => {
    const q = { query: strings.join("?"), values };
    queries.push(q);
    return [];
  };
  sql.transaction = async list => {
    queries.push(...list);
    return list.map(() => []);
  };
  const pg = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await pg.addBooking(staffBooking, { status: "confirmed", source: "staff", notify: false });
  assert.ok(!queries.some(q => /notification_outbox \(/.test(q.query) && /INSERT/.test(q.query)));
  const insert = queries.find(q => /INSERT INTO bookings/.test(q.query));
  assert.ok(insert.values.includes("staff"));
  assert.ok(insert.values.includes("confirmed"));
  const row = { id: "b", name: "n", created_at: new Date().toISOString(), checkin: future, checkout: "", guests: 1 };
  const sqlRows = [
    { ...row, source: "staff" },
    { ...row, id: "c", source: "", coupon_code: "EARLY20", coupon_offer: "Early Bird" },
  ];
  const reader = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => Object.assign(() => sqlRows, { transaction: async () => [] }) },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  const [staff, website] = await reader.getBookings();
  assert.equal(staff.source, "staff");
  assert.equal(website.source, undefined);
  assert.ok(!staff.couponCode, "older rows without the column read as no code");
  assert.equal(website.couponCode, "EARLY20");
  assert.equal(website.couponOffer, "Early Bird");
});

test("staff can add a confirmed booking without notifying the guest", async () => {
  const added = [];
  const db = {
    getRooms: async () => [{ id: "deluxe-room", name: "Deluxe Room", hidden: false }],
    getBanquetPackages: async () => [],
    getHalls: async () => [],
    getOffers: offersForTests,
    addBooking: async (b, options) => (added.push({ b, options }), { ...b, id: "new", bookingStatus: options.status }),
  };
  const route = adminRoute("bookings", db, true);
  const body = {
    name: "Walk-in Guest",
    mobile: "+919999999999",
    city: "Pune",
    roomType: "Deluxe Room",
    roomId: "deluxe-room",
    roomsRequested: 1,
    checkin: future,
    checkout: futureOut,
    guests: 2,
    bookingStatus: "confirmed",
  };
  const res = await route.POST(jsonRequest("POST", body));
  assert.equal(res.status, 201);
  assert.equal((await res.json()).item.id, "new");
  assert.equal(added[0].b.city, "Pune");
  assert.equal(added[0].b.roomType, "Deluxe Room");
  assert.deepEqual(added[0].options, { status: "confirmed", source: "staff", notify: false });
  assert.equal((await route.POST(jsonRequest("POST", { ...body, bookingStatus: "checked-in" }))).status, 400);
  assert.equal((await route.POST(jsonRequest("POST", { ...body, paymentStatus: "paid" }))).status, 400);
  const past = await route.POST(jsonRequest("POST", { ...body, checkin: "2000-01-01", checkout: "2000-01-02" }));
  assert.equal(past.status, 400);
  assert.equal((await past.json()).error, dates.dateError("2000-01-01", "2000-01-02", true));
  const defaulted = await route.POST(jsonRequest("POST", { ...body, bookingStatus: undefined }));
  assert.equal(defaulted.status, 201);
  assert.equal(added.at(-1).options.status, "confirmed");
  assert.equal(added.length, 2);
  assert.equal(added[0].b.couponCode, "", "no code, nothing recorded");
  const coded = await route.POST(jsonRequest("POST", { ...body, couponCode: "early20" }));
  assert.equal(coded.status, 201);
  assert.equal(added.at(-1).b.couponCode, "EARLY20");
  assert.equal(added.at(-1).b.couponOffer, "Early Bird");
  const expired = await route.POST(jsonRequest("POST", { ...body, couponCode: "OLD10" }));
  assert.equal(expired.status, 400, "staff follow the same offer rules as the website");
  assert.equal(added.length, 3);
});

test("offer codes resolve to the matching current offer, an error, or nothing when none was entered", () => {
  const offers = [
    { title: "Early Bird", discount: "20%", code: "EARLY20", validFrom: "", validTo: "", active: true },
    { title: "Old", discount: "10%", code: "OLD10", validFrom: "", validTo: "2000-01-01", active: true },
  ];
  assert.equal(dates.resolveCoupon(offers, "  "), null);
  assert.deepEqual(dates.resolveCoupon(offers, "early20"), {
    coupon: { code: "EARLY20", title: "Early Bird", percent: 20 },
  });
  assert.match(dates.resolveCoupon(offers, "OLD10").error, /don't recognise this offer code/);
});

test("two offers can never share a code, and codes are saved in capitals", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  const blank = { description: "", discount: "", validFrom: "", validTo: "", active: true };
  const early = await store.db.addOffer({ ...blank, title: "Early", code: " early20 " });
  assert.equal(early.code, "EARLY20");
  await assert.rejects(
    store.db.addOffer({ ...blank, title: "Copy", code: "Early20" }),
    e => e.name === "OfferCodeTakenError" && /Early/.test(e.message),
  );
  const other = await store.db.addOffer({ ...blank, title: "Weekend", code: "WEEKEND15" });
  await assert.rejects(store.db.updateOffer(other.id, { code: "early20" }), e => e.name === "OfferCodeTakenError");
  assert.equal((await store.db.updateOffer(early.id, { code: "early20", title: "Early bird" })).code, "EARLY20");
  await store.db.addOffer({ ...blank, title: "No code A", code: "" });
  await store.db.addOffer({ ...blank, title: "No code B", code: "" });
  assert.equal(store.saved().offers.length, 4, "offers without a code never clash");
  const offers = adminRoute(
    "offers",
    {
      addOffer: async () => {
        throw new OfferCodeTakenError("The code is already used.");
      },
    },
    true,
  );
  const res = await offers.POST(jsonRequest("POST", { title: "Copy", code: "EARLY20" }));
  assert.equal(res.status, 409);
});

test("requests sent before offer codes had their own fields show the code there", async () => {
  const legacy = {
    id: "old",
    name: "Asha",
    createdAt: "2026-11-01T00:00:00Z",
    specialRequests: "Coupon EARLY20 (Early Bird (rooms)) · Quiet room · high floor",
  };
  const store = jsonStore({
    bookings: [
      legacy,
      { ...legacy, id: "old-plain", specialRequests: "Coupon codes? None, thanks" },
      // Saved after the change: its note is the guest's own text, even if it looks like the old format.
      { ...legacy, id: "new", couponCode: "", couponOffer: "", specialRequests: "Coupon FREE (fake)" },
    ],
    config: { rooms: [] },
  });
  const old = await store.db.getBooking("old");
  assert.equal(old.couponCode, "EARLY20");
  assert.equal(old.couponOffer, "Early Bird (rooms)");
  assert.equal(old.specialRequests, "Quiet room · high floor");
  assert.equal((await store.db.getBooking("old-plain")).specialRequests, "Coupon codes? None, thanks");
  const fresh = await store.db.getBooking("new");
  assert.equal(fresh.couponCode, "");
  assert.equal(fresh.specialRequests, "Coupon FREE (fake)");
  const only = jsonStore({
    bookings: [{ ...legacy, specialRequests: "Coupon WEEKEND15 (Weekend)" }],
    config: { rooms: [] },
  });
  const [onlyCode] = await only.db.getBookings();
  assert.equal(onlyCode.couponCode, "WEEKEND15");
  assert.equal(onlyCode.specialRequests, "");
  const reader = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": {
        neon: () =>
          Object.assign(
            () => [
              { id: "a", created_at: "2026-11-01", special_requests: "Coupon EARLY20 (Early Bird)", coupon_code: null },
              { id: "b", created_at: "2026-11-02", special_requests: "Coupon FREE (fake)", coupon_code: "" },
            ],
            { transaction: async () => [] },
          ),
      },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  const [a, b] = await reader.getBookings();
  assert.equal(a.couponCode, "EARLY20");
  assert.equal(a.specialRequests, "");
  assert.equal(b.couponCode, "");
  assert.equal(b.specialRequests, "Coupon FREE (fake)");
});

test("calendar weeks start on Monday and stays are split across weeks into lanes", () => {
  const cal = load("src/components/admin/calendar-layout.ts");
  const weeks = cal.monthWeeks("2026-11");
  assert.equal(weeks.length, 6);
  assert.equal(weeks[0][0], "2026-10-26");
  assert.equal(weeks.at(-1)[6], "2026-12-06");
  assert.ok(weeks.every(w => w.length === 7));
  const stay = [{ id: "s", start: "2026-11-28", end: "2026-11-30" }];
  const week5 = cal.layoutWeek(weeks[4], stay, 3);
  assert.deepEqual(week5.segments, [
    { id: "s", lane: 0, from: 5, to: 6, continuesBefore: false, continuesAfter: true },
  ]);
  const week6 = cal.layoutWeek(weeks[5], stay, 3);
  assert.deepEqual(week6.segments, [
    { id: "s", lane: 0, from: 0, to: 0, continuesBefore: true, continuesAfter: false },
  ]);
  const crowd = ["a", "b", "c", "d"].map(id => ({ id, start: "2026-11-04", end: "2026-11-04" }));
  const busy = cal.layoutWeek(weeks[1], crowd, 3);
  assert.equal(busy.segments.length, 3);
  assert.equal(busy.hidden[2], 1);
  assert.equal(busy.hidden[0], 0);
  // A longer stay starting the same day takes the first lane; a later one reuses a free lane.
  const mixed = cal.layoutWeek(
    weeks[1],
    [
      { id: "short", start: "2026-11-02", end: "2026-11-02" },
      { id: "long", start: "2026-11-02", end: "2026-11-05" },
      { id: "after", start: "2026-11-03", end: "2026-11-03" },
    ],
    3,
  );
  const lane = id => mixed.segments.find(s => s.id === id).lane;
  assert.equal(lane("long"), 0);
  assert.equal(lane("short"), 1);
  assert.equal(lane("after"), 1);
});

test("a request can name an active banquet hall, with the event guest limit", () => {
  assert.equal(dates.HALL_PREFIX, "Banquet hall - ");
  const halls = [
    { name: "Fourth-floor banquet hall", active: true },
    { name: "Lower-level banquet hall", active: false },
  ];
  const ask = (roomType, guests = 300) => dates.resolveStay({ roomType, checkin: future, guests }, [], [], halls);
  const hall = ask("Banquet hall - Fourth-floor banquet hall");
  assert.equal(hall.stay.event, true);
  assert.equal(hall.stay.roomsRequested, 0);
  assert.equal(hall.stay.guests, 300);
  assert.equal(hall.stay.roomType, "Banquet hall - Fourth-floor banquet hall");
  assert.equal(ask("Banquet hall - Fourth-floor banquet hall", 301).error, "Please enter between 1 and 300 guests.");
  const unknown = "The room, hall or package you chose is no longer offered. Please refresh the page and choose again.";
  // Switched off, renamed or never there: the guest is asked to choose again.
  assert.equal(ask("Banquet hall - Lower-level banquet hall").error, unknown);
  assert.equal(ask("Banquet hall - No such hall").error, unknown);
  assert.equal(
    dates.resolveStay({ roomType: "Banquet hall - Fourth-floor banquet hall", checkin: future, guests: 50 }, [], [])
      .error,
    unknown,
    "no halls given, no hall accepted",
  );
});

test("a hall shows guests only the facts the hotel has given", () => {
  assert.deepEqual(hotelContent.hallFacts({ location: " Fourth floor ", capacity: "Up to 300 guests", area: "" }), [
    ["Location", "Fourth floor"],
    ["Capacity", "Up to 300 guests"],
  ]);
  assert.deepEqual(hotelContent.hallFacts({ location: "", capacity: "  ", area: "4,000 sq ft" }), [
    ["Area", "4,000 sq ft"],
  ]);
});

test("the booking API accepts an active hall and refuses one that is switched off", async () => {
  const before = records.length;
  const event = { ...payload, checkout: "", guests: 250 };
  const ok = await booking.POST(request({ ...event, roomType: "Banquet hall - Fourth-floor banquet hall" }));
  assert.equal(ok.status, 201);
  assert.equal(records.at(-1).roomType, "Banquet hall - Fourth-floor banquet hall");
  assert.equal(records.at(-1).roomsRequested, 0);
  const off = await booking.POST(request({ ...event, roomType: "Banquet hall - Lower-level banquet hall" }));
  assert.equal(off.status, 400);
  assert.equal(
    (await off.json()).error,
    "The room, hall or package you chose is no longer offered. Please refresh the page and choose again.",
  );
  assert.equal(records.length, before + 1);
});

test("staff can add a booking for an active hall, not for one that is switched off", async () => {
  const added = [];
  const route = adminRoute(
    "bookings",
    {
      getRooms: async () => [],
      getBanquetPackages: async () => [],
      getHalls: async () => [
        { name: "Fourth-floor banquet hall", active: true },
        { name: "Lower-level banquet hall", active: false },
      ],
      getOffers: offersForTests,
      addBooking: async (b, options) => (added.push(b), { ...b, id: "hall", bookingStatus: options.status }),
    },
    true,
  );
  const body = { name: "Event Guest", mobile: "+919999999999", checkin: future, guests: 280 };
  const ok = await route.POST(jsonRequest("POST", { ...body, roomType: "Banquet hall - Fourth-floor banquet hall" }));
  assert.equal(ok.status, 201);
  assert.equal(added[0].roomType, "Banquet hall - Fourth-floor banquet hall");
  assert.equal(added[0].roomsRequested, 0);
  const off = await route.POST(jsonRequest("POST", { ...body, roomType: "Banquet hall - Lower-level banquet hall" }));
  assert.equal(off.status, 400);
  assert.equal(added.length, 1);
});

test("admin names a hall request and counts it as an event, not a room stay", () => {
  const format = loadFormat();
  const { translations } = load("src/lib/i18n.ts");
  const en = key => translations.en[key] ?? key;
  const hi = key => translations.hi[key] ?? key;
  assert.equal(format.requestType(en, "Banquet hall - Fourth-floor banquet hall"), "Hall: Fourth-floor banquet hall");
  assert.equal(format.requestType(hi, "Banquet hall - Fourth-floor banquet hall"), "हॉल: Fourth-floor banquet hall");
  assert.equal(format.requestType(en, "Banquet hall"), "Banquet hall", "the hall still to be chosen");
  assert.equal(format.isRoomStay({ roomType: "Banquet hall - X", roomsRequested: 0 }), false);
  assert.equal(format.isRoomStay({ roomType: "Banquet hall - X" }), false);
  assert.equal(format.roomsRequested([{ roomType: "Banquet hall - X", roomsRequested: 0 }]), 0);
});

test("admin names an 'Any room type' request in its language and counts its rooms", () => {
  const format = loadFormat();
  const { translations } = load("src/lib/i18n.ts");
  const en = key => translations.en[key] ?? key;
  const hi = key => translations.hi[key] ?? key;
  assert.equal(format.requestType(en, "Any room type"), "Any room type");
  assert.equal(format.requestType(hi, "Any room type"), "कोई भी कमरा");
  assert.equal(format.isRoomStay({ roomType: "Any room type", roomsRequested: 2 }), true);
  assert.equal(format.roomsRequested([{ roomType: "Any room type", roomsRequested: 2 }]), 2);
});

test("the sitemap lists the bar's page, the packages page and every active hall page", async () => {
  const sitemap = load(
    "src/app/sitemap.ts",
    {
      "@/lib/db": {
        getRooms: async () => [{ slug: "deluxe-room", hidden: false }],
        getHalls: async () => [
          { slug: "fourth-floor-hall", active: true },
          { slug: "lower-level-hall", active: false },
        ],
      },
    },
    { process: { env: { NEXT_PUBLIC_SITE_URL: "https://hotel.example" } } },
  );
  const urls = (await sitemap.default()).map(entry => entry.url);
  assert.ok(urls.includes("https://hotel.example/banquet"));
  assert.ok(urls.includes("https://hotel.example/dining/bar"), "Re-Treat Bar's own page");
  assert.ok(urls.includes("https://hotel.example/banquet/packages"));
  assert.ok(urls.includes("https://hotel.example/banquet/halls/fourth-floor-hall"));
  assert.ok(!urls.some(url => url.includes("lower-level-hall")), "a hall switched off has no page");
  assert.ok(urls.includes("https://hotel.example/rooms/deluxe-room"));
});

test("a room request can't borrow the event guest limit by also naming an event", () => {
  const rooms = [{ id: "deluxe-room", name: "Deluxe Room", hidden: false }];
  const mixed = dates.resolveStay(
    { roomId: "deluxe-room", roomType: "Banquet hall", checkin: future, checkout: futureOut, guests: 300 },
    rooms,
    [],
  );
  assert.equal(mixed.error, "Please enter between 1 and 20 guests.");
});

test("calendar places hidden-room stays under their room and shows every day of a multi-day event", () => {
  const cal = load("src/components/admin/calendar-layout.ts");
  const rooms = [
    { id: "suite", name: "Suite", hidden: true },
    { id: "deluxe-room", name: "Deluxe Room" },
  ];
  assert.equal(cal.roomFor({ roomId: "suite", roomType: "Suite" }, rooms)?.id, "suite");
  assert.equal(cal.roomFor({ roomType: "Deluxe Room" }, rooms)?.id, "deluxe-room");
  assert.equal(cal.roomFor({ roomType: "Banquet hall" }, rooms), undefined);
  // Room stays end the night before check-out; events include their end date; single days are one day.
  assert.equal(cal.lastDay({ checkin: "2026-12-05", checkout: "2026-12-07" }, true), "2026-12-06");
  assert.equal(cal.lastDay({ checkin: "2026-12-05", checkout: "2026-12-06" }, false), "2026-12-06");
  assert.equal(cal.lastDay({ checkin: "2026-12-05", checkout: "" }, false), "2026-12-05");
  assert.equal(cal.lastDay({ checkin: "2026-12-05", checkout: "2026-12-05" }, true), "2026-12-05");
});

test("booking steppers stay within the server's limits", () => {
  const format = loadFormat();
  assert.equal(format.clampCount("0", 1, 10), 1);
  assert.equal(format.clampCount(11, 1, 10), 10);
  assert.equal(format.clampCount("abc", 1, 20), 1);
  assert.equal(format.clampCount("2.7", 1, 20), 2);
  assert.equal(format.clampCount(250, 1, 20), 20);
});

test("admin shows the fixed request types in the admin's language and leaves names as entered", () => {
  const format = loadFormat();
  const hi = {
    "admin.opt.hall": "बैंक्वेट हॉल",
    "admin.opt.dining": "भोजन पूछताछ",
    "admin.opt.package": "बैंक्वेट - {name}",
  };
  const t = key => hi[key] ?? key;
  assert.equal(format.requestType(t, "Banquet hall"), "बैंक्वेट हॉल");
  assert.equal(format.requestType(t, "Dining enquiry"), "भोजन पूछताछ");
  assert.equal(format.requestType(t, "Banquet - Gold"), "बैंक्वेट - Gold");
  assert.equal(format.requestType(t, "Deluxe Room"), "Deluxe Room");
});

test("the booking and tracking APIs answer 400, not 500, to a body that is not a JSON object", async () => {
  const track = load("src/app/api/track/route.ts", {
    "next/server": response,
    "@/lib/db": { StorageUnavailableError: class extends Error {}, getBookingByIdAndEmail: async () => null },
    "@/lib/request-limit": { allowRequest: () => true, clientKey: () => "test" },
    "@/lib/reservation": dates,
    "@/lib/json-body": jsonBody,
  });
  for (const body of ["null", "[]", "42", '"text"', "{not json"]) {
    const send = url => new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body });
    assert.equal((await booking.POST(send("http://localhost/api/book"))).status, 400, "book " + body);
    assert.equal((await track.POST(send("http://localhost/api/track"))).status, 400, "track " + body);
  }
});

test("the booking API refuses an oversized body even when it is streamed without a Content-Length", async () => {
  const before = records.length;
  const big = new TextEncoder().encode(JSON.stringify({ ...payload, specialRequests: "x".repeat(20_000) }));
  const streamed = new Request("http://localhost/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        for (let i = 0; i < big.length; i += 1000) controller.enqueue(big.slice(i, i + 1000));
        controller.close();
      },
    }),
    duplex: "half",
  });
  assert.equal(streamed.headers.get("content-length"), null);
  assert.equal((await booking.POST(streamed)).status, 413);
  assert.equal(records.length, before, "nothing saved");
});

test("arrival dates are limited to two years ahead and stays to 90 nights", () => {
  const room = [{ id: "r", name: "Room", hidden: false }];
  const stay = (checkin, checkout) => dates.resolveStay({ roomId: "r", checkin, checkout, guests: 2 }, room, []);
  assert.ok(stay(inDays(729), inDays(731)).stay, "two years ahead is fine");
  assert.match(stay(inDays(740), inDays(742)).error, /two years/);
  assert.match(stay("9999-01-01", "9999-01-03").error, /two years/);
  assert.ok(stay(future, inDays(30 + 90)).stay, "90 nights is fine");
  assert.match(stay(future, inDays(30 + 91)).error, /90 nights/);
  const event = dates.resolveStay({ roomType: "Banquet hall", checkin: inDays(800), guests: 50 }, room, []);
  assert.match(event.error, /two years/);
});

test("offer codes check the offer's minimum notice and minimum stay against the requested dates", () => {
  const offers = [
    {
      title: "Early Bird",
      discount: "20%",
      code: "EARLY20",
      validFrom: "",
      validTo: "",
      active: true,
      minAdvanceDays: 30,
    },
    { title: "Weekend", discount: "15%", code: "WEEKEND15", validFrom: "", validTo: "", active: true, minNights: 2 },
  ];
  const today = "2026-12-01";
  const stay = (checkin, checkout = "") => ({ checkin, checkout });
  assert.match(
    dates.resolveCoupon(offers, "EARLY20", today, stay("2026-12-20", "2026-12-22")).error,
    /at least 30 days/,
  );
  assert.equal(dates.resolveCoupon(offers, "EARLY20", today, stay("2026-12-31", "2027-01-02")).coupon.code, "EARLY20");
  assert.match(dates.resolveCoupon(offers, "WEEKEND15", today, stay("2026-12-04", "2026-12-05")).error, /2 nights/);
  assert.match(dates.resolveCoupon(offers, "WEEKEND15", today, stay("2026-12-04")).error, /2 nights/);
  assert.equal(
    dates.resolveCoupon(offers, "WEEKEND15", today, stay("2026-12-04", "2026-12-06")).coupon.code,
    "WEEKEND15",
  );
});

test("the booking API refuses an offer code whose conditions the request doesn't meet", async () => {
  const conditional = load("src/app/api/book/route.ts", {
    "@/lib/json-body": jsonBody,
    "@/lib/notifications": { deliverNotifications: async () => ({ configured: false }) },
    "next/server": response,
    "@/lib/db": {
      ...db,
      getOffers: async () => [
        {
          title: "Early Bird",
          discount: "20%",
          code: "EARLY20",
          validFrom: "",
          validTo: "",
          active: true,
          minAdvanceDays: 60,
        },
      ],
    },
    "@/lib/reservation": dates,
    "@/lib/request-limit": { allowRequest: () => true, clientKey: () => "test" },
  });
  const res = await conditional.POST(request({ ...payload, couponCode: "EARLY20" }));
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.field, "couponCode");
  assert.match(body.error, /at least 60 days/);
});

test("hotel settings start from the built-in defaults and staff changes are stored", async () => {
  const content = load("src/lib/hotel-content.ts");
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  const db = store.db;
  const initial = await db.getSettings();
  assert.equal(initial.legalEntity, "Ganga Imperial Hospitality Pvt. Ltd.", "the registered name the hotel gave");
  assert.equal(initial.retentionMonths, content.DEFAULT_SETTINGS.retentionMonths);
  // Times are saved in the house style ("2 pm"), whatever staff typed.
  const saved = await db.updateSettings({ checkIn: "2:00 PM", legalEntity: "Example Hotels LLP" });
  assert.equal(saved.checkIn, "2 pm");
  assert.equal(saved.cancellation, content.DEFAULT_SETTINGS.cancellation, "unchanged fields keep their default");
  assert.deepEqual(store.saved().settings, { checkIn: "2 pm", legalEntity: "Example Hotels LLP" });
  assert.equal((await db.getSettings()).legalEntity, "Example Hotels LLP");
});

test("times saved before the house style was fixed are shown in it, and other text is kept as written", async () => {
  const store = jsonStore({
    bookings: [],
    config: { rooms: [] },
    settings: {
      checkIn: "12:00 noon",
      checkOut: "Ask at reception",
      restaurantHours: "6:00 am - 10:30 pm",
      barHours: "2:00 PM - 11:00 PM",
    },
  });
  const settings = await store.db.getSettings();
  assert.deepEqual(
    [settings.checkIn, settings.checkOut, settings.restaurantHours, settings.barHours],
    ["12 noon", "Ask at reception", "6 am – 10:30 pm", "2 pm – 11 pm"],
  );
  assert.equal(settings.legalEntity, "Ganga Imperial Hospitality Pvt. Ltd.", "other settings are untouched");
});

test("times read in the house style: 11 am, 10:30 pm, 12 noon, and a range with an en dash", () => {
  for (const [text, house] of [
    ["11:00 am", "11 am"],
    ["11 AM", "11 am"],
    ["6.30 a.m.", "6:30 am"],
    ["10:30 pm", "10:30 pm"],
    ["14:00", "2 pm"],
    ["23:45", "11:45 pm"],
    ["12:00 noon", "12 noon"],
    ["12 pm", "12 noon"],
    ["12:00", "12 noon"],
    ["12 am", "12 midnight"],
    ["00:00", "12 midnight"],
    ["12:30 am", "12:30 am"],
    ["12:30 pm", "12:30 pm"],
  ])
    assert.equal(timeFormat.houseTime(text), house, text);
  // Not exactly one time: left for houseHours to keep as written.
  for (const text of ["12", "13 pm", "9:75 am", "1:00 noon", "1:00 pm onwards", "Ask at reception", ""])
    assert.equal(timeFormat.houseTime(text), null, text);
  assert.deepEqual(timeFormat.houseRange("6:00 am – 10:30 pm"), ["6 am", "10:30 pm"]);
  assert.deepEqual(timeFormat.houseRange("7am-11pm"), ["7 am", "11 pm"]);
  assert.deepEqual(timeFormat.houseRange("7 am to 3:30 pm"), ["7 am", "3:30 pm"]);
  assert.equal(timeFormat.houseRange("7 am"), null);
  assert.equal(timeFormat.houseRange("7 am – late"), null);
  assert.equal(timeFormat.houseHours(" 6:00 am — 10:30 pm "), "6 am – 10:30 pm");
  assert.equal(timeFormat.houseHours("11:00 am"), "11 am");
  assert.equal(timeFormat.houseHours(" Open all day "), "Open all day");
  // The house style still reads as times for the Hotel structured data.
  const seo = load("src/lib/seo.ts", { "@/lib/reservation": dates, "@/lib/config": SEO_CONFIG });
  assert.equal(seo.isoTime("11 am"), "11:00");
  assert.equal(seo.isoTime("12 noon"), "12:00");
  assert.equal(seo.openingHours("6 am – 10:30 pm"), "Mo-Su 06:00-22:30");
});

test("Postgres keeps hotel settings in one row, created on first use", async () => {
  const queries = [];
  let stored = null;
  const sql = (strings, ...values) => ({ query: strings.join("?"), values });
  sql.query = async (text, params = []) => {
    queries.push(text);
    if (/^SELECT value FROM hotel_settings/.test(text)) return stored ? [{ value: stored }] : [];
    if (/^INSERT INTO hotel_settings/.test(text)) stored = params[0];
    return [];
  };
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  assert.equal((await db.getSettings()).checkIn, hotelContent.DEFAULT_SETTINGS.checkIn, "the default until changed");
  await db.updateSettings({ checkIn: "14:00" });
  assert.ok(queries.some(q => /CREATE TABLE IF NOT EXISTS hotel_settings/.test(q)));
  // Stored, and read back, in the house style.
  assert.equal(JSON.parse(stored).checkIn, "2 pm");
  assert.equal((await db.getSettings()).checkIn, "2 pm");
});

test("settings, offers and content items accept the new fields with safe defaults", () => {
  const offer = validation.parseInput(validation.OFFER_SCHEMA, { title: "Monsoon" });
  assert.equal(offer.data.minAdvanceDays, 0);
  assert.equal(offer.data.minNights, 0);
  assert.equal(offer.data.sample, false);
  assert.equal(validation.parseInput(validation.OFFER_SCHEMA, { title: "x", minNights: 31 }).ok, false);
  assert.equal(validation.parseInput(validation.BANQUET_SCHEMA, { name: "Gold" }).data.sample, false);
  assert.equal(validation.parseInput(validation.DINING_SCHEMA, { name: "Thali" }).data.sample, false);
  // A drink for Re-Treat Bar's list on /dining.
  assert.equal(
    validation.parseInput(validation.DINING_SCHEMA, { name: "Lime soda", category: "bar" }).data.category,
    "bar",
  );
  assert.equal(validation.parseInput(validation.DINING_SCHEMA, { name: "Lime soda", category: "pub" }).ok, false);
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "Suite" }).data.sampleRate, false);
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "Suite" }).data.doubleRate, "");
  assert.equal(
    validation.parseInput(validation.ROOM_SCHEMA, { name: "Suite", doubleRate: " ₹7,500/night " }).data.doubleRate,
    "₹7,500/night",
  );
  assert.equal(validation.parseInput(validation.ROOM_SCHEMA, { name: "Suite", doubleRate: "x".repeat(41) }).ok, false);
  const settings = validation.parseInput(
    validation.SETTINGS_SCHEMA,
    { checkIn: " 12:00 ", retentionMonths: 24, restaurantHours: " 7:30 am – 10:30 pm " },
    { partial: true },
  );
  assert.deepEqual(settings.data, {
    checkIn: "12:00",
    restaurantHours: "7:30 am – 10:30 pm",
    retentionMonths: 24,
  });
  // Re-Treat Bar's hours are a setting again (21 December 2026); blank hides them.
  assert.deepEqual(
    validation.parseInput(validation.SETTINGS_SCHEMA, { barHours: " 2 pm – 11 pm " }, { partial: true }).data,
    {
      barHours: "2 pm – 11 pm",
    },
  );
  assert.equal(validation.parseInput(validation.SETTINGS_SCHEMA, { barHours: "" }, { partial: true }).ok, true);
  assert.equal(
    validation.parseInput(validation.SETTINGS_SCHEMA, { barHours: "x".repeat(81) }, { partial: true }).ok,
    false,
  );
  assert.equal(validation.parseInput(validation.SETTINGS_SCHEMA, { retentionMonths: -1 }, { partial: true }).ok, false);
  assert.equal(
    validation.parseInput(validation.SETTINGS_SCHEMA, { privacyContactEmail: "nope" }, { partial: true }).ok,
    false,
  );
});

test("staff read and change hotel settings through a validated, admin-only API that refreshes the site", async () => {
  const saved = [];
  const revalidated = [];
  const db = {
    getSettings: async () => ({ ...hotelContent.DEFAULT_SETTINGS }),
    updateSettings: async changes => (saved.push(changes), { ...hotelContent.DEFAULT_SETTINGS, ...changes }),
  };
  const anonymous = adminRoute("settings", db, false);
  assert.equal((await anonymous.GET()).status, 401);
  assert.equal((await anonymous.PATCH(jsonRequest("PATCH", { checkIn: "12:00" }))).status, 401);
  const route = adminRoute("settings", db, true, revalidated);
  assert.equal((await (await route.GET()).json()).retentionMonths, hotelContent.DEFAULT_SETTINGS.retentionMonths);
  assert.equal((await route.PATCH(jsonRequest("PATCH", { unknown: "x" }))).status, 400);
  assert.equal((await route.PATCH(jsonRequest("PATCH", { retentionMonths: "12" }))).status, 400);
  assert.equal(saved.length, 0);
  const res = await route.PATCH(
    jsonRequest("PATCH", { checkIn: " 12:00 noon ", legalEntity: "Ganga Imperial Pvt. Ltd." }),
  );
  assert.equal(res.status, 200);
  assert.deepEqual(saved, [{ checkIn: "12:00 noon", legalEntity: "Ganga Imperial Pvt. Ltd." }]);
  assert.equal((await res.json()).item.checkIn, "12:00 noon");
  assert.ok(revalidated.length === 1 && revalidated[0][0] === "/");
});

// ---------- Staff tooling: restorable deletes, audit log, paging, CSV export ----------
const guestRequest = (overrides = {}) => ({
  name: "Asha Verma",
  mobile: "+919999999999",
  email: "asha@example.in",
  city: "",
  country: "",
  gender: "other",
  roomType: "Deluxe Room",
  checkin: future,
  checkout: futureOut,
  guests: 2,
  amount: 0,
  ...overrides,
});

test("a deleted request moves to Deleted: hidden everywhere else, restorable, then erased after 30 days", async () => {
  const store = jsonStore({ bookings: [], enquiries: [], config: { rooms: [] } });
  const { db } = store;
  const kept = await db.addBooking(guestRequest());
  const removed = await db.addBooking(guestRequest({ email: "gone@example.in" }));
  assert.equal(await db.deleteBooking(removed.id), true);
  assert.deepEqual(
    (await db.getBookings()).map(b => b.id),
    [kept.id],
  );
  assert.equal(await db.getBooking(removed.id), null, "notifications treat it as deleted");
  assert.equal(await db.getBookingByIdAndEmail(removed.id.slice(0, 8), "gone@example.in"), null, "not trackable");
  const deleted = await db.getBookings({ deleted: true });
  assert.deepEqual(
    deleted.map(b => b.id),
    [removed.id],
  );
  assert.ok(deleted[0].deletedAt);
  assert.equal(await db.restoreBooking(removed.id), true);
  assert.equal((await db.getBookings()).length, 2);
  assert.equal(await db.restoreBooking("missing"), false);

  await db.deleteBooking(removed.id);
  assert.equal(await db.purgeDeletedBefore(new Date(Date.now() - 60_000)), 0, "recently deleted requests are kept");
  assert.equal(await db.purgeDeletedBefore(new Date(Date.now() + 60_000)), 1);
  assert.equal((await db.getBookings({ deleted: true })).length, 0);
  assert.deepEqual(
    store.saved().notificationJobs.map(j => j.bookingId),
    [kept.id],
    "its notification event goes with it",
  );
  assert.equal(store.saved().bookings.length, 1);
});

test("an older enquiry can be deleted, restored and erased the same way", async () => {
  const enquiry = {
    id: "e1",
    name: "G",
    phone: "",
    email: "",
    type: "",
    guests: 1,
    checkin: "",
    checkout: "",
    message: "",
    status: "new",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
  const store = jsonStore({ bookings: [], enquiries: [enquiry], config: { rooms: [] } });
  const { db } = store;
  assert.equal(await db.deleteEnquiry("e1"), true);
  assert.equal((await db.getEnquiries()).length, 0);
  assert.equal((await db.getEnquiries({ deleted: true })).length, 1);
  assert.equal(await db.restoreEnquiry("e1"), true);
  assert.equal((await db.getEnquiries()).length, 1);
  await db.deleteEnquiry("e1");
  assert.equal(await db.purgeDeletedBefore(new Date(Date.now() + 60_000)), 1);
  assert.equal(store.saved().enquiries.length, 0);
});

test("staff can permanently erase a deleted request (a guest's erasure request) but not a live one", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  const { db } = store;
  const b = await db.addBooking(guestRequest());
  assert.equal(await db.eraseBooking(b.id), false, "only from Deleted");
  await db.deleteBooking(b.id);
  assert.equal(await db.eraseBooking(b.id), true);
  assert.equal(store.saved().bookings.length, 0);
  assert.equal(store.saved().notificationJobs.length, 0);
});

test("retention also empties Deleted after 30 days, even before a retention period is chosen", async () => {
  const purged = [];
  const retention = load("src/lib/retention.ts", {
    "@/lib/db": {
      purgeRequestsBefore: async () => 0,
      purgeDeletedBefore: async date => (purged.push(date.toISOString()), 2),
      getSettings: async () => ({ retentionMonths: 0 }),
    },
  });
  const now = new Date("2026-12-31T00:00:00.000Z");
  assert.deepEqual(await retention.purgeExpiredRequests(now), { configured: false, deleted: 0, erasedFromDeleted: 2 });
  assert.deepEqual(purged, ["2026-12-01T00:00:00.000Z"]);
});

test("requests load in pages: recent and open ones first, then older pages on demand", async () => {
  const at = (id, createdAt, bookingStatus, checkin, checkout) => ({
    ...guestRequest(),
    id,
    createdAt,
    bookingStatus,
    checkin,
    checkout,
  });
  const store = jsonStore({
    bookings: [
      at("old-open", "2025-01-01T00:00:00.000Z", "pending", "2025-02-01", "2025-02-02"),
      at("old-done", "2025-01-02T00:00:00.000Z", "checked-out", "2025-02-01", "2025-02-02"),
      at("old-future", "2025-01-03T00:00:00.000Z", "cancelled", "2026-08-01", "2026-08-02"),
      at("older-done", "2024-06-01T00:00:00.000Z", "checked-out", "2024-07-01", "2024-07-02"),
      at("recent", "2026-07-01T00:00:00.000Z", "checked-out", "2026-07-02", "2026-07-03"),
    ],
    config: { rooms: [] },
  });
  const ids = list => list.map(b => b.id);
  assert.deepEqual(ids(await store.db.getBookings({ since: "2026-06-01" })), ["recent", "old-future", "old-open"]);
  assert.deepEqual(ids(await store.db.getBookings({ before: "2026-06-01T00:00:00.000Z", limit: 2 })), [
    "old-future",
    "old-done",
  ]);
  assert.deepEqual(ids(await store.db.getBookings({ before: "2025-01-02T00:00:00.000Z", limit: 2 })), [
    "old-open",
    "older-done",
  ]);
});

test("the requests API pages its list and validates the paging parameters", async () => {
  const calls = [];
  const route = adminRoute("bookings", { getBookings: async opts => (calls.push(opts), []) }, true);
  const get = query => route.GET(new Request("http://localhost/api/bookings" + query));
  assert.equal((await get("?since=2026-06-01")).status, 200);
  assert.equal((await get("?before=2026-06-01T00:00:00.000Z&limit=200")).status, 200);
  assert.equal((await get("?deleted=1")).status, 200);
  assert.equal((await get("")).status, 200);
  assert.deepEqual(calls, [
    { since: "2026-06-01" },
    { before: "2026-06-01T00:00:00.000Z", limit: 200 },
    { deleted: true },
    {},
  ]);
  for (const bad of ["?since=yesterday", "?before=nope", "?before=2026-06-01T00:00:00.000Z&limit=5000"])
    assert.equal((await get(bad)).status, 400, bad);
});

test("deleting from the dashboard moves a request to Deleted; staff can restore it or erase it from there", async () => {
  const calls = [];
  const db = {
    deleteBooking: async id => (calls.push(["delete", id]), id === "b1"),
    restoreBooking: async id => (calls.push(["restore", id]), id === "b1"),
    eraseBooking: async id => (calls.push(["erase", id]), id === "b1"),
    updateBooking: async () => null,
  };
  const route = adminRoute("bookings", db, true);
  const del = query => route.DELETE(new Request("http://localhost/api/bookings" + query, { method: "DELETE" }));
  assert.equal((await del("?id=b1")).status, 200);
  assert.equal((await route.PATCH(jsonRequest("PATCH", { id: "b1", restore: true }))).status, 200);
  assert.equal((await route.PATCH(jsonRequest("PATCH", { id: "zz", restore: true }))).status, 404);
  assert.equal((await route.PATCH(jsonRequest("PATCH", { id: "b1", restore: "yes" }))).status, 400);
  assert.equal((await del("?id=b1&permanent=1")).status, 200);
  assert.equal((await del("?id=zz&permanent=1")).status, 404);
  assert.deepEqual(calls, [
    ["delete", "b1"],
    ["restore", "b1"],
    ["restore", "zz"],
    ["erase", "b1"],
    ["erase", "zz"],
  ]);
});

test("every staff change is recorded with who made it, without guest details", async () => {
  const audits = [];
  const offers = adminRoute(
    "offers",
    {
      addOffer: async d => ({ ...d, id: "o1" }),
      updateOffer: async (id, d) => ({ id, title: "Monsoon", ...d }),
      deleteOffer: async () => true,
    },
    true,
    [],
    audits,
  );
  await offers.POST(jsonRequest("POST", { title: "Monsoon" }));
  await offers.PATCH(jsonRequest("PATCH", { id: "o1", active: false, discount: "10%" }));
  await offers.DELETE(new Request("http://localhost/api/offers?id=o1", { method: "DELETE" }));
  assert.deepEqual(
    audits.map(a => [a.actor, a.action, a.target, a.targetId, a.summary && JSON.parse(a.summary)]),
    [
      ["staff@hotel.in", "create", "offers", "o1", { label: "Monsoon" }],
      ["staff@hotel.in", "update", "offers", "o1", { label: "Monsoon", fields: ["active", "discount"] }],
      ["staff@hotel.in", "delete", "offers", "o1", ""],
    ],
  );
  audits.length = 0;
  const bookings = adminRoute(
    "bookings",
    {
      updateBooking: async (id, d) => ({ ...guestRequest(), id, ...d }),
      deleteBooking: async () => true,
    },
    true,
    [],
    audits,
  );
  await bookings.PATCH(jsonRequest("PATCH", { id: "3f9a12bc-0000", bookingStatus: "confirmed" }));
  await bookings.DELETE(new Request("http://localhost/api/bookings?id=3f9a12bc-0000", { method: "DELETE" }));
  assert.deepEqual(
    audits.map(a => [a.action, a.target, a.targetId, JSON.parse(a.summary)]),
    [
      ["status", "bookings", "3f9a12bc-0000", { reference: "3F9A12BC", status: "confirmed" }],
      ["delete", "bookings", "3f9a12bc-0000", { reference: "3F9A12BC" }],
    ],
  );
  assert.ok(!JSON.stringify(audits).includes("Asha"), "no guest names in the log");
});

test("a failed audit write never undoes or fails the change staff made", async () => {
  const offers = adminRoute(
    "offers",
    { updateOffer: async (id, d) => ({ id, title: "Monsoon", ...d }) },
    true,
    [],
    "throw",
  );
  assert.equal((await offers.PATCH(jsonRequest("PATCH", { id: "o1", active: false }))).status, 200);
});

test("the activity log is stored newest first, capped, and readable by staff only", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  for (let i = 0; i < 5; i++)
    await store.db.addAuditEntry({
      actor: "a@b.in",
      action: "update",
      target: "offers",
      targetId: "o" + i,
      summary: "",
    });
  const log = await store.db.getAuditLog(3);
  assert.deepEqual(
    log.map(e => e.targetId),
    ["o4", "o3", "o2"],
  );
  assert.ok(log[0].id && log[0].at);
  const route = adminRoute("audit", { getAuditLog: async () => log }, false);
  assert.equal((await route.GET(new Request("http://localhost/api/audit"))).status, 401);
  const staff = adminRoute("audit", { getAuditLog: async n => log.slice(0, n) }, true);
  assert.equal((await (await staff.GET(new Request("http://localhost/api/audit"))).json()).length, 3);
});

test("staff can export requests as CSV that spreadsheets can't run as formulas", async () => {
  const route = adminRoute(
    "bookings/export",
    {
      getBookings: async () => [
        {
          ...guestRequest({ name: '=HYPERLINK("http://x")', specialRequests: 'Late "arrival", please' }),
          id: "3f9a12bc-0000",
          bookingStatus: "pending",
          roomsRequested: 2,
          couponCode: "EARLY20",
          createdAt: "2026-11-28T10:30:00.000Z",
        },
      ],
    },
    true,
  );
  const res = await route.GET(new Request("http://localhost/api/bookings/export"));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/csv/);
  assert.match(res.headers.get("content-disposition"), /attachment; filename="requests-\d{4}-\d{2}-\d{2}\.csv"/);
  const [header, row] = (await res.text()).replace(/^﻿/, "").trim().split("\r\n");
  assert.match(header, /^Reference,Received,Name,Phone,Email,/);
  assert.ok(row.startsWith('3F9A12BC,2026-11-28 16:00,"\'=HYPERLINK(""http://x"")"'), row);
  assert.ok(row.includes('"Late ""arrival"", please"'));
  const anonymous = adminRoute("bookings/export", {}, false);
  assert.equal((await anonymous.GET(new Request("http://localhost/api/bookings/export"))).status, 401);
});

test("a room added with a deleted room's name never takes over that room's past requests", async () => {
  const store = jsonStore({
    bookings: [
      { ...guestRequest(), id: "b-old", roomId: "suite", roomType: "Suite", createdAt: "2026-01-01T00:00:00.000Z" },
    ],
    config: { rooms: [{ id: "suite", name: "Suite", text: "", image: "", rate: "", sample: false }] },
  });
  assert.equal(await store.db.deleteRoom("suite"), true);
  const again = await store.db.addRoom({ name: "Suite", text: "", image: "", rate: "", sample: false });
  assert.notEqual(again.id, "suite");
  const fresh = jsonStore({
    bookings: [
      { ...guestRequest(), id: "b", roomId: "garden", roomType: "Garden", createdAt: "2026-01-01T00:00:00.000Z" },
    ],
    config: { rooms: [] },
  });
  const garden = await fresh.db.addRoom({ name: "Garden", text: "", image: "", rate: "", sample: false });
  assert.notEqual(garden.id, "garden", "an id older requests still point to is never reused");
});

test("local storage never loses a request when many arrive at once", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  await Promise.all(Array.from({ length: 25 }, (_, i) => store.db.addBooking(guestRequest({ name: "Guest " + i }))));
  assert.equal(store.saved().bookings.length, 25);
  assert.equal(store.saved().notificationJobs.length, 25);
});

test("the calendar tells room stays from events by the request itself, even after its room type is deleted", () => {
  const format = loadFormat();
  assert.equal(format.isRoomStay({ roomType: "Premium Room", roomsRequested: 1 }), true, "room since deleted");
  assert.equal(format.isRoomStay({ roomType: "Old Room Name" }), true, "older request without a room count");
  assert.equal(format.isRoomStay({ roomType: "Banquet hall", roomsRequested: 0 }), false);
  assert.equal(format.isRoomStay({ roomType: "Banquet - Gold", roomsRequested: 0 }), false);
  assert.equal(format.isRoomStay({ roomType: "Dining enquiry" }), false);
  assert.equal(format.isRoomStay({ roomType: "Banquet hall" }), false, "older event request without a count");
});

test("the calendar and the booking form name a room the same way", () => {
  const format = loadFormat();
  assert.equal(format.roomValue({ id: "7", name: "Suite", slug: "suite" }), "room:7");
  assert.equal(format.roomValue({ name: "Suite", slug: "suite" }), "room:Suite");
});

test("analytics counts the rooms requested, not banquet or dining requests", () => {
  const format = loadFormat();
  const requests = [
    { roomType: "Deluxe Room", roomsRequested: 2 },
    { roomType: "Suite" },
    { roomType: "Banquet - Gold", roomsRequested: 0 },
    { roomType: "Dining enquiry", roomsRequested: 0 },
  ];
  assert.equal(format.roomsRequested(requests), 3);
});

test("Leaving today includes single-day events and dining, not only stays with a check-out date", () => {
  const format = loadFormat();
  const today = "2026-12-05";
  const checkedIn = b => ({ bookingStatus: "checked-in", checkout: "", ...b });
  assert.equal(format.dueToLeave(checkedIn({ checkin: "2026-12-05" }), today), true, "one-day banquet");
  assert.equal(format.dueToLeave(checkedIn({ checkin: "2026-12-03", checkout: "2026-12-05" }), today), true);
  assert.equal(format.dueToLeave(checkedIn({ checkin: "2026-12-04", checkout: "2026-12-06" }), today), false);
  assert.equal(format.dueToLeave({ bookingStatus: "confirmed", checkin: "2026-12-05", checkout: "" }, today), false);
});

test("the privacy email in Settings accepts real addresses and refuses broken ones", () => {
  const parse = email =>
    validation.parseInput(validation.SETTINGS_SCHEMA, { privacyContactEmail: email }, { partial: true });
  for (const ok of ["reservations@gangaimperial.com", "stay.privacy@hotel.co.in", ""])
    assert.equal(parse(ok).ok, true, ok);
  for (const bad of ["nope", "a b@cd.in", "staff@hotel", "@hotel.in"]) assert.equal(parse(bad).ok, false, bad);
});

test("a request in Deleted keeps its notification waiting: not sent, not counted, sent if restored", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  const { db } = store;
  const b = await db.addBooking(guestRequest());
  await db.deleteBooking(b.id);
  assert.deepEqual(await db.claimNotificationJobs({ force: true }), []);
  assert.equal((await db.countNotifications()).pending, 0, "deleted requests don't show as waiting to send");
  assert.equal(store.saved().notificationJobs.length, 1, "the event is kept while the request can be restored");
  await db.restoreBooking(b.id);
  assert.deepEqual(
    (await db.claimNotificationJobs({ force: true })).map(j => j.bookingId),
    [b.id],
  );
});

test("a request in Deleted can't have its status changed", async () => {
  const store = jsonStore({ bookings: [], config: { rooms: [] } });
  const b = await store.db.addBooking(guestRequest());
  await store.db.deleteBooking(b.id);
  assert.equal(await store.db.updateBooking(b.id, { bookingStatus: "confirmed" }), null);
  assert.equal(store.saved().bookings[0].bookingStatus, "pending");
});

test("Postgres leaves notifications of deleted requests waiting and refuses their status changes", async () => {
  const queries = [];
  const sql = strings => {
    queries.push(strings.join("?"));
    return [];
  };
  sql.query = async text => (queries.push(text), []);
  sql.transaction = async () => [];
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.claimNotificationJobs({});
  assert.match(
    queries.at(-1),
    /NOT EXISTS \(SELECT 1 FROM bookings b WHERE b\.id = notification_outbox\.booking_id AND b\.deleted_at IS NOT NULL\)/,
  );
  await db.countNotifications();
  assert.match(queries.at(-1), /NOT EXISTS/);
  await db.updateBooking("b1", { bookingStatus: "confirmed" });
  assert.match(queries.at(-1), /WHERE id = \? AND deleted_at IS NULL RETURNING \*/);
});

test("older pages are asked for by an exact ISO time", async () => {
  const route = adminRoute("bookings", { getBookings: async () => [] }, true);
  const get = query => route.GET(new Request("http://localhost/api/bookings" + query));
  for (const bad of ["?before=1", "?before=Nov%201%202026", "?before=2026-06-01"])
    assert.equal((await get(bad)).status, 400, bad);
  assert.equal((await get("?before=2026-06-01T00:00:00Z")).status, 200);
});

// ---------- Second review ----------
test("date arithmetic on a half-typed date gives no date instead of crashing the form", () => {
  assert.equal(dates.addDaysISO("20261-01-01", 90), "");
  assert.equal(dates.addDaysISO("", 90), "");
  assert.equal(dates.addDaysISO("2026-12-30", 3), "2027-01-02");
});

test("an existing Postgres database gets the seeded content flagged as samples once, when the columns are added", async () => {
  const queries = [];
  const sql = strings => (queries.push(strings.join("?")), []);
  sql.query = async (text, params = []) => (queries.push(text + " " + JSON.stringify(params)), []);
  sql.transaction = async () => [];
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      // The built-in rooms now carry real rates: the backfill must not depend on them.
      "./config": {
        DEFAULT_TEAM: [],
        DEFAULT_HALLS: [],
        SITE_CONFIG: { rooms: [{ name: "Deluxe Room", rate: "₹5,000/night" }] },
      },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  await db.prepareStorage();
  const all = queries.join("\n");
  for (const [table, ids] of [
    ["offers", "'offer-001', 'offer-002', 'offer-003'"],
    ["banquet_packages", "'banq-001', 'banq-002', 'banq-003'"],
    ["dining_options", "'din-001', 'din-002', 'din-003', 'din-004', 'din-005'"],
  ]) {
    assert.ok(
      all.includes(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS sample BOOLEAN\n`) ||
        all.includes(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS sample BOOLEAN `),
      table + ": column added without a default first",
    );
    assert.ok(all.includes(`UPDATE ${table} SET sample = (id IN (${ids})) WHERE sample IS NULL`), table + " backfill");
    assert.ok(all.includes(`ALTER TABLE ${table} ALTER COLUMN sample SET DEFAULT false`), table + " default");
  }
  assert.ok(
    all.includes(
      "UPDATE offers SET min_advance_days = CASE WHEN id = 'offer-001' THEN 30 ELSE 0 END WHERE min_advance_days IS NULL",
    ),
  );
  assert.ok(
    all.includes(
      "UPDATE offers SET min_nights = CASE WHEN id = 'offer-002' THEN 2 ELSE 0 END WHERE min_nights IS NULL",
    ),
  );
  // Rows stored before sample_rate existed are compared with the rates the site was first seeded with.
  assert.ok(
    all.includes(
      'UPDATE rooms SET sample_rate = ((name, rate) IN (($1, $2), ($3, $4), ($5, $6), ($7, $8))) WHERE sample_rate IS NULL ["Deluxe Room","₹3,000/night","Premium Room","₹4,500/night","Suite","₹8,000/night","Family Room","₹5,500/night"]',
    ),
    "sample-rate backfill",
  );
  assert.ok(
    all.includes("ALTER TABLE rooms ADD COLUMN IF NOT EXISTS double_rate TEXT DEFAULT ''"),
    "double rate column",
  );
});

test("delivery leaves a notification waiting when its request is only in Deleted", async () => {
  const discarded = [],
    marked = [];
  const notifications = load(
    "src/lib/notifications.ts",
    {
      "node:crypto": { createHmac },
      "@/lib/db": {
        claimNotificationJobs: async () => [{ id: "e1", bookingId: "in-deleted", attempts: 0 }],
        getBooking: async () => null,
        isBookingInDeleted: async id => id === "in-deleted",
        discardNotification: async id => discarded.push(id),
        markNotification: async (id, ok) => marked.push([id, ok]),
      },
    },
    {
      process: {
        env: {
          NOTIFICATION_WEBHOOK_URL: "https://notifications.example.test/hotel",
          NOTIFICATION_WEBHOOK_SECRET: "test-secret-that-is-at-least-32-characters",
        },
      },
      fetch: async () => ({ ok: true }),
    },
  );
  assert.equal((await notifications.deliverNotifications()).delivered, 0);
  assert.deepEqual(discarded, []);
  assert.deepEqual(marked, []);
});

test("an enquiry in Deleted can't have its status changed", async () => {
  const enquiry = {
    id: "e1",
    name: "G",
    phone: "",
    email: "",
    type: "",
    guests: 1,
    checkin: "",
    checkout: "",
    message: "",
    status: "new",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
  const store = jsonStore({ bookings: [], enquiries: [enquiry], config: { rooms: [] } });
  await store.db.deleteEnquiry("e1");
  assert.equal(await store.db.updateEnquiryStatus("e1", "contacted"), null);
  assert.equal(store.saved().enquiries[0].status, "new");
  assert.equal(await store.db.isBookingInDeleted("e1"), false, "only requests count, and only ones in Deleted");
});

test("older pages never skip requests sent in the same millisecond", async () => {
  const at = (id, createdAt) => ({ ...guestRequest(), id, createdAt, bookingStatus: "checked-out" });
  const t = "2025-01-01T10:00:00.000Z";
  const store = jsonStore({
    bookings: [at("a", t), at("b", t), at("c", "2025-01-01T09:00:00.000Z")],
    config: { rooms: [] },
  });
  const page = async (before, beforeId) => (await store.db.getBookings({ before, beforeId, limit: 1 })).map(b => b.id);
  assert.deepEqual(await page("2025-01-01T10:00:00.001Z"), ["b"]);
  assert.deepEqual(await page(t, "b"), ["a"]);
  assert.deepEqual(await page(t, "a"), ["c"]);
});

test("the calendar can load the requests whose stays fall in a given month", async () => {
  const at = (id, checkin, checkout) => ({
    ...guestRequest(),
    id,
    checkin,
    checkout,
    createdAt: "2024-01-01T00:00:00.000Z",
  });
  const store = jsonStore({
    bookings: [
      at("inside", "2025-02-10", "2025-02-12"),
      at("across-start", "2025-01-30", "2025-02-02"),
      at("one-day-event", "2025-02-28", ""),
      at("before", "2025-01-10", "2025-01-12"),
      at("after", "2025-03-01", "2025-03-03"),
    ],
    config: { rooms: [] },
  });
  const ids = (await store.db.getBookings({ staysFrom: "2025-02-01", staysTo: "2025-02-28" })).map(b => b.id).sort();
  assert.deepEqual(ids, ["across-start", "inside", "one-day-event"]);
  const calls = [];
  const route = adminRoute("bookings", { getBookings: async q => (calls.push(q), []) }, true);
  const get = q => route.GET(new Request("http://localhost/api/bookings" + q));
  assert.equal((await get("?staysFrom=2025-02-01&staysTo=2025-02-28")).status, 200);
  assert.equal((await get("?before=2025-01-01T10:00:00.000Z&beforeId=b&limit=50")).status, 200);
  assert.deepEqual(calls, [
    { staysFrom: "2025-02-01", staysTo: "2025-02-28" },
    { before: "2025-01-01T10:00:00.000Z", beforeId: "b", limit: 50 },
  ]);
  for (const bad of [
    "?staysFrom=2025-02-01",
    "?staysFrom=2025-03-01&staysTo=2025-02-01",
    "?before=2025-01-01T10:00:00.000Z&beforeId=a%20b",
  ])
    assert.equal((await get(bad)).status, 400, bad);
});

test("activity entries store structured details the admin can translate, and never a reviewer's name", async () => {
  const audits = [];
  const reviews = adminRoute(
    "reviews",
    { addReview: async d => ({ ...d, id: "r1" }), updateReview: async (id, d) => ({ id, name: "Priya Sharma", ...d }) },
    true,
    [],
    audits,
  );
  await reviews.POST(jsonRequest("POST", { name: "Priya Sharma", text: "Lovely" }));
  await reviews.PATCH(jsonRequest("PATCH", { id: "r1", rating: 4 }));
  assert.ok(!JSON.stringify(audits).includes("Priya"), "reviewers are guests");
  assert.deepEqual(JSON.parse(audits[1].summary), { fields: ["rating"] });
  audits.length = 0;
  const settings = adminRoute(
    "settings",
    { updateSettings: async c => ({ ...hotelContent.DEFAULT_SETTINGS, ...c }) },
    true,
    [],
    audits,
  );
  await settings.PATCH(jsonRequest("PATCH", { checkIn: "12:00" }));
  assert.deepEqual(JSON.parse(audits[0].summary), { fields: ["checkIn"] });
});

test("Postgres merges a settings change into the stored settings in one statement", async () => {
  const queries = [];
  const sql = strings => (queries.push(strings.join("?")), []);
  sql.query = async text => (
    queries.push(text),
    /RETURNING value/.test(text) ? [{ value: JSON.stringify({ checkIn: "14:00" }) }] : []
  );
  const db = load(
    "src/lib/db.ts",
    {
      fs: { default: {} },
      path: { default: path.posix },
      "./validation": validation,
      "./config": { DEFAULT_TEAM: [], DEFAULT_HALLS: [], SITE_CONFIG: { rooms: [] } },
      "./hotel-content": hotelContent,
      "./time-format": timeFormat,
      "@neondatabase/serverless": { neon: () => sql },
    },
    { process: { env: { DATABASE_URL: "test-only" }, cwd: () => "/virtual" } },
  );
  const saved = await db.updateSettings({ checkIn: "14:00" });
  assert.match(
    queries.at(-1),
    /DO UPDATE SET value = \(hotel_settings\.value::jsonb \|\| EXCLUDED\.value::jsonb\)::text RETURNING value/,
  );
  // The merged row as Postgres returns it (here still "14:00", as saved before the house style) is shown in it.
  assert.equal(saved.checkIn, "2 pm");
});

test("CSV cells with a semicolon are quoted, so spreadsheets that split on it can't start a formula", async () => {
  const route = adminRoute(
    "bookings/export",
    {
      getBookings: async () => [
        {
          ...guestRequest({ name: "a;=1+1" }),
          id: "3f9a12bc-0000",
          bookingStatus: "pending",
          createdAt: "2026-11-28T10:30:00.000Z",
        },
      ],
    },
    true,
  );
  const text = await (await route.GET(new Request("http://localhost/api/bookings/export"))).text();
  assert.ok(text.includes('"a;=1+1"'), text);
});

test("activity details read in the admin's language", () => {
  const format = loadFormat();
  const hi = {
    "admin.status.confirmed": "पुष्ट",
    "admin.f.discount": "छूट",
    "admin.setting.checkIn": "चेक-इन का समय",
    "admin.exportedCount": "{n} अनुरोध",
  };
  const t = key => hi[key] ?? key;
  assert.equal(
    format.describeChange(t, JSON.stringify({ reference: "3F9A12BC", status: "confirmed" })),
    "3F9A12BC · पुष्ट",
  );
  assert.equal(
    format.describeChange(t, JSON.stringify({ label: "Monsoon", fields: ["discount", "odd"] })),
    "Monsoon · छूट, odd",
  );
  assert.equal(format.describeChange(t, JSON.stringify({ fields: ["checkIn"] })), "चेक-इन का समय");
  assert.equal(format.describeChange(t, JSON.stringify({ count: 12 })), "12 अनुरोध");
  assert.equal(format.describeChange(t, ""), "–");
  assert.equal(format.describeChange(t, "plain text"), "plain text");
});

test("admin request failures read in the admin's language; the server's own messages are kept", async () => {
  const hi = {
    "admin.networkError": "सर्वर तक नहीं पहुँच सके।",
    "admin.requestFailed": "सर्वर पर कुछ गड़बड़ हुई।",
    "admin.storageUnavailable": "अभी बदलाव सहेजे नहीं जा सकते।",
  };
  const t = key => hi[key] ?? key;
  const api = fetchImpl => load("src/components/admin/api.ts", {}, { fetch: fetchImpl });
  const offline = api(async () => {
    throw new TypeError("Failed to fetch");
  });
  const network = await offline.adminRequest("/api/offers").catch(e => e);
  assert.equal(offline.errorText(t, network), "सर्वर तक नहीं पहुँच सके।");
  assert.doesNotMatch(network.message, /Failed to fetch/);
  const broken = api(async () => new Response("<html>oops</html>", { status: 502 }));
  assert.equal(broken.errorText(t, await broken.adminRequest("/api/offers").catch(e => e)), "सर्वर पर कुछ गड़बड़ हुई।");
  const refused = api(async () => Response.json({ error: "The code is already used." }, { status: 409 }));
  assert.equal(
    refused.errorText(t, await refused.adminRequest("/api/offers").catch(e => e)),
    "The code is already used.",
  );
  // A server fault or unwritable storage is worded by the dashboard, even when the server sends English text.
  const fault = api(async () => Response.json({ error: "Something went wrong on the server." }, { status: 500 }));
  assert.equal(fault.errorText(t, await fault.adminRequest("/api/offers").catch(e => e)), "सर्वर पर कुछ गड़बड़ हुई।");
  const readOnly = api(async () => Response.json({ error: "Changes can't be saved right now." }, { status: 503 }));
  assert.equal(
    readOnly.errorText(t, await readOnly.adminRequest("/api/offers").catch(e => e)),
    "अभी बदलाव सहेजे नहीं जा सकते।",
  );
  assert.equal(offline.errorText(t, "plain"), "plain");
});

test("the receipt shows, copies and saves the same 8-character reference, and never promises a room", () => {
  const copy = load("src/lib/request-copy.ts");
  const id = "3f9a12bc-5d6e-4f70-8a9b-0c1d2e3f4a5b";
  assert.equal(copy.guestReference(id), "3F9A12BC");
  const rows = [
    ["Room", "Any room type"],
    ["Guests", "2"],
  ];
  const text = copy.receiptSummary(id, rows, "");
  assert.match(text, /^Hotel Ganga Imperial: your request\nReference: 3F9A12BC\n/);
  assert.ok(!text.includes(id), "the full id is never shown to the guest");
  assert.ok(text.includes("Room: Any room type\nGuests: 2"));
  assert.ok(text.includes("Nothing has been charged, and no room, hall or table is held yet."));
  assert.ok(!/confirmed\b(?! yet)/i.test(text.replace("not yet confirmed", "")), "never says confirmed");
  assert.ok(!text.includes("Reply time"), "no reply window until the hotel sets one");
  assert.ok(copy.receiptSummary(id, rows, "within 2 hours").includes("Reply time: within 2 hours"));
});

const loadNavData = (db, log = silentLog) =>
  load("src/lib/navigation-data.ts", { "@/lib/db": db, "@/lib/log": log, react: { cache: fn => fn } });

test("the header menu lists visible rooms and active halls in order, without empty facts", () => {
  const { headerMenu } = loadNavData({});
  const menu = headerMenu(
    [
      { name: "Deluxe Room", slug: "deluxe-room", rate: "₹5,000/night", sampleRate: false, hidden: false },
      { name: "Hidden", slug: "hidden", rate: "₹1/night", hidden: true },
      { name: "Family Room", slug: "family-room", rate: "₹5,500 / night", sampleRate: true },
      { name: "No Rate", slug: "no-rate", rate: "" },
    ],
    [
      { name: "Fourth-floor banquet hall", slug: "fourth-floor-hall", capacity: "Up to 300 guests", active: true },
      { name: "Closed", slug: "closed", capacity: "", active: false },
      { name: "Lower-level banquet hall", slug: "lower-level-hall", capacity: "", active: true },
    ],
  );
  assert.deepEqual(menu.rooms, [
    { name: "Deluxe Room", slug: "deluxe-room", fromRate: "₹5,000", sampleRate: false },
    { name: "Family Room", slug: "family-room", fromRate: "₹5,500", sampleRate: true },
    { name: "No Rate", slug: "no-rate", fromRate: "", sampleRate: false },
  ]);
  assert.deepEqual(menu.halls, [
    { name: "Fourth-floor banquet hall", slug: "fourth-floor-hall", capacity: "Up to 300 guests" },
    { name: "Lower-level banquet hall", slug: "lower-level-hall", capacity: "" },
  ]);
});

test("getHeaderMenu returns null when storage fails, and logs it", async () => {
  const logged = [];
  const { getHeaderMenu } = loadNavData(
    { getRooms: async () => Promise.reject(new Error("down")), getHalls: async () => [] },
    { logError: event => logged.push(event), logWarning: () => {} },
  );
  assert.equal(await getHeaderMenu(), null);
  assert.deepEqual(logged, ["header.menu_failed"]);
});

// ---------- Rooms pages: filters, photos, the opening line, the stay estimate, amenity icons ----------
const roomsLib = () =>
  load("src/lib/rooms.ts", { "@/lib/reservation": dates, "@/lib/config": load("src/lib/config.ts", {}, {}) });
const R = (name, rate, extra = {}) => ({
  id: name,
  slug: name,
  name,
  text: "",
  image: "/images/" + name + ".jpeg",
  rate,
  sample: false,
  inRoom: [],
  services: [],
  ...extra,
});

test("room filters: price, inclusions and sort, keeping rooms without a rate", () => {
  const rooms = roomsLib();
  const list = [
    R("a", "₹6,000/night", { inRoom: ["Wi-Fi"] }),
    R("b", "", { inRoom: ["Wi-Fi"] }),
    R("c", "₹4,000/night"),
  ];
  const names = f => rooms.filterRooms(list, { sort: "ours", maxRate: null, includes: [], ...f }).map(r => r.name);
  assert.deepEqual(names({}), ["a", "b", "c"]);
  assert.deepEqual(names({ maxRate: 5000 }), ["b", "c"], "a room without a rate is never filtered out by price");
  assert.deepEqual(names({ includes: ["Wi-Fi"] }), ["a", "b"]);
  assert.deepEqual(names({ includes: ["Wi-Fi", "Breakfast"] }), [], "every chosen inclusion must be there");
  assert.deepEqual(names({ sort: "price-asc" }), ["c", "a", "b"]);
  assert.deepEqual(names({ sort: "price-desc" }), ["a", "c", "b"], "a room without a rate sorts last both ways");
  const services = [R("d", "₹4,000/night", { services: ["Complimentary breakfast"] })];
  assert.equal(
    rooms.filterRooms(services, { sort: "ours", maxRate: null, includes: ["Complimentary breakfast"] }).length,
    1,
  );
  assert.deepEqual(
    rooms.roomInclusions([
      R("x", "", { inRoom: ["Wi-Fi", "TV"], services: ["Tea"] }),
      R("y", "", { inRoom: ["TV", "Desk"] }),
    ]),
    ["Wi-Fi", "TV", "Tea", "Desk"],
  );
});

test("rate bounds need two different rates", () => {
  const rooms = roomsLib();
  assert.equal(rooms.rateBounds([R("a", "₹4,000/night"), R("b", "₹4,000/night"), R("c", "")]), null);
  assert.equal(rooms.rateBounds([R("a", "₹4,000/night")]), null);
  assert.deepEqual(rooms.rateBounds([R("a", "₹4,000/night"), R("b", "₹7,500/night"), R("c", "")]), {
    min: 4000,
    max: 7500,
  });
});

test("a room's photos: main first, extras after, no repeats, at most nine", () => {
  const rooms = roomsLib();
  const p = rooms.roomPhotos({
    name: "Suite",
    image: "/images/room-suite.jpeg",
    sample: false,
    photos: ["/images/room-suite-lounge.jpeg", "/images/room-suite.jpeg", "/images/room-suite-lounge.jpeg"],
  });
  assert.deepEqual(
    p.map(x => x.src),
    ["/images/room-suite.jpeg", "/images/room-suite-lounge.jpeg"],
  );
  assert.equal(p[0].caption, "Suite bedroom");
  assert.equal(p[1].caption, "Suite sitting area");
  const many = rooms.roomPhotos({
    name: "X",
    image: "/images/a.jpeg",
    sample: true,
    photos: Array.from({ length: 12 }, (_, i) => `/images/p${i}.jpeg`),
  });
  assert.equal(many.length, 9);
  assert.deepEqual([many[0].caption, many[0].sample], ["X", true], "an unknown main photo: the room's name and flag");
  assert.deepEqual([many[1].caption, many[1].sample], ["X", false]);
  assert.deepEqual(rooms.roomPhotos({ name: "Y", image: "/images/a.jpeg", sample: false }).length, 1, "no extras");
});

test("the rooms lede names the count and the cheapest and dearest rooms", () => {
  const rooms = roomsLib();
  const four = [
    R("Deluxe Room", "₹4,000/night"),
    R("Premium Room", "₹5,000/night"),
    R("Suite", "₹7,500/night"),
    R("Family Room", "₹6,000/night"),
  ];
  assert.equal(
    rooms.roomsLede(four),
    "Four room types in Sarnath, from the Deluxe Room to the Suite. Tell us your dates and we'll suggest the one that suits your stay.",
  );
  assert.equal(
    rooms.roomsLede([R("Garden Room", ""), R("Suite", "")]),
    "Two room types in Sarnath, from the Garden Room to the Suite. Tell us your dates and we'll suggest the one that suits your stay.",
    "without rates, list order",
  );
  assert.equal(
    rooms.roomsLede([four[0]]),
    "Our Deluxe Room in Sarnath. Tell us your dates and we'll reply with your room and rate.",
  );
  assert.equal(rooms.roomsLede([]), "Tell us your dates and we'll suggest the room that suits your stay.");
});

test("the stay estimate counts nights in UTC and needs valid dates and a rate", () => {
  const rooms = roomsLib();
  const deluxe = R("Deluxe Room", "₹4,000/night");
  const at = (checkin, checkout, extra = {}) =>
    rooms.stayEstimate(deluxe, { checkin, checkout, rooms: 1, guests: 2, ...extra });
  const start = inDays(40),
    end = dates.addDaysISO(start, 3);
  assert.deepEqual(at(start, end), { nights: 3, total: 12000 });
  assert.deepEqual(at(start, end, { rooms: 2, guests: 2 }), { nights: 3, total: 24000 });
  assert.equal(at(end, start), null, "check-out before check-in");
  assert.equal(at("", ""), null);
  assert.equal(at(start, ""), null);
  assert.equal(rooms.stayEstimate(R("x", ""), { checkin: start, checkout: end, rooms: 1, guests: 1 }), null);
  // Across a month end: whole days, never a DST or time-zone shift.
  const year = Number(dates.hotelToday().slice(0, 4)) + 1;
  assert.deepEqual(at(`${year}-03-30`, `${year}-04-02`), { nights: 3, total: 12000 });
});

test("each inclusion gets an icon from its wording", () => {
  const { amenityIcon } = roomsLib();
  assert.deepEqual(
    [
      "Wi-Fi",
      "Air conditioning",
      "Television",
      "Work desk",
      "Complimentary breakfast",
      "Sitting area",
      "Separate living room",
      "Premium bath amenities",
      "Premium toiletries",
      "Welcome drink",
      "Late check-out, subject to availability",
      "Double bed and single bed",
      "Extra floor space",
      "Extra bedding",
      "Something new",
    ].map(amenityIcon),
    [
      "wifi",
      "air",
      "tv",
      "desk",
      "breakfast",
      "seating",
      "living",
      "bath",
      "bath",
      "drink",
      "checkout",
      "bed",
      "space",
      "bedding",
      "other",
    ],
  );
});

// ---------- Dining and banquet pages: the /banquet opening line, a hall's capacity plate, venue icons ----------
const venuesLib = () => load("src/lib/venues.ts", { "@/lib/rooms": roomsLib() });

test("the /banquet opening line counts the halls and claims nothing new", () => {
  const { hallsLede } = venuesLib();
  const hall = name => ({ name });
  assert.equal(
    hallsLede([hall("Trisul"), hall("Tarang")]),
    "Two halls for weddings, receptions, corporate events and family functions, with in-house catering and rooms for your guests in the same building.",
  );
  assert.match(hallsLede([hall("Trisul")]), /^A hall for weddings/);
  assert.match(hallsLede([]), /^Weddings, receptions, corporate events and family functions, with in-house catering/);
});

test("a hall's capacity is split around its number for the plate, or left whole when it has none", () => {
  const { capacityParts } = venuesLib();
  assert.deepEqual(capacityParts("Up to 300 guests"), { before: "Up to", number: "300", after: "guests" });
  assert.deepEqual(capacityParts(" 1,200 guests "), { before: "", number: "1,200", after: "guests" });
  assert.deepEqual(capacityParts("Up to 150"), { before: "Up to", number: "150", after: "" });
  assert.equal(capacityParts("Ask us"), null);
  assert.equal(capacityParts(""), null);
});

test("each hall use, feature and package inclusion gets an icon from its wording", () => {
  const { venueIcon } = venuesLib();
  assert.deepEqual(
    [
      "Weddings",
      "Receptions",
      "Corporate events",
      "Family functions",
      "Birthday parties",
      "In-house catering",
      "Hall rental",
      "Hall decoration",
      "Floral decoration",
      "Sound system",
      "Stage set-up",
      "Stage and lighting",
      "Up to 300 guests",
      "Fourth floor",
      "Something new",
    ].map(venueIcon),
    [
      "wedding",
      "reception",
      "corporate",
      "family",
      "party",
      "catering",
      "hall",
      "decoration",
      "decoration",
      "sound",
      "stage",
      "lighting",
      "guests",
      "floor",
      "other",
    ],
  );
});
