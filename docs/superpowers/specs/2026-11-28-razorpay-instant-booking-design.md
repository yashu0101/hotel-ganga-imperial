# Instant Room Booking with Razorpay: Design

Status: draft for the hotel's review, 28 November 2026. Branch `feat/razorpay-instant-booking`.

## Goal

Guests book a room stay on the website, pay through Razorpay, and the stay is confirmed as soon as the payment
succeeds. The website is the hotel's only sales channel (no online travel agencies, no channel manager), so the
website's own room counts are the truth.

## Decisions

1. **Scope.** Only room stays are paid online. Banquet, celebrations and dining stay request-only, exactly as today.
2. **Master switch.** A new setting `onlineBooking` (Admin → Settings, default **off**). Off means today's request flow
   everywhere. A room type takes instant bookings only when the switch is on, Razorpay is configured, and the room has
   `inventory > 0` and `baseRate > 0`. Any other room type keeps the request flow, so the hotel can roll out one room
   type at a time and switch everything back in one click.
3. **Inventory.** `Room.inventory` is how many rooms of that type the hotel sells (0–200). `Room.maxGuests` is the
   guest limit per room (1–10). A `RoomBlock` takes units out of sale for a date range (`from`, `to` exclusive,
   `units`, `note`): maintenance, owner use, a group held by phone.
4. **What occupies a room on a night.** A booking that is not in Deleted, has that `roomId`, covers the night
   (`checkin <= night < checkout`) and either has `bookingStatus` `confirmed` or `checked-in`, or is an unexpired hold
   (`paymentStatus` `pending` and `holdExpiresAt` in the future). Pending requests without a hold still never block a
   room, as today. Free units for a night = `inventory − blocked units − occupying rooms`. A stay is available when
   every night has at least `roomsRequested` free.
5. **Rates.** `Room.baseRate` and `Room.weekendRate` are whole rupees per room per night (`weekendRate` 0 means "same
   as base"; Friday and Saturday nights are weekend nights). A `RateOverride` sets the rate for a date range (`from`,
   `to` exclusive). When overrides overlap, the most recently created one wins. There is no extra-guest charge.
6. **Price.** All money is stored and computed in **paise** (integers). For each night and each room: the rate, minus
   the offer discount (the offer's percentage, when a valid code is entered), plus GST. The GST rate is chosen from
   `settings.taxSlabs` by the **discounted per-room nightly rate**. The shipped default is 5% up to and including
   ₹7,500 and 18% above. It must be confirmed by the hotel's accountant, and the launch checklist lists it until
   `taxRatesConfirmed` is ticked. Discount and GST are each rounded half-up to the paisa on every night line. The
   amount shown to the guest **includes taxes**, and the server always works out the price again itself; the
   browser's figures are only for display.
7. **Deposit or full payment.** `settings.paymentMode` is `full` (default) or `deposit`, with `depositPercent` (1–100).
   With a deposit, "pay now" is `ceil(total × percent / 100)` paise and the rest is shown as payable at the hotel.
8. **Hold.** Starting payment atomically saves the booking with `holdExpiresAt = now + holdMinutes` (default 15)
   only if every night still has room. Then the server creates a Razorpay order (amount = pay now, `receipt` =
   booking id, `notes.bookingId`). Razorpay Checkout opens with `timeout` = hold minutes − 3 minutes. If creating the
   order fails, the hold is released at once (`paymentStatus: "failed"`).
9. **Confirmation.** A payment is confirmed by **either** (a) the browser posting the Checkout response
   (`razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`) with a valid signature
   (`HMAC_SHA256(order_id + "|" + payment_id, key secret)`), **or** (b) a webhook (`order.paid` / `payment.captured`)
   with a valid `X-Razorpay-Signature` over the raw body. Both go through one idempotent `recordPayment()`. It checks
   that the amount and currency match the order, then sets `paymentStatus: "paid"`, `bookingStatus: "confirmed"`,
   `amountPaid` and `paymentId`, and queues one `reservation.confirmed` notification.
10. **Late payments.** If the payment arrives after the hold expired, availability is checked again (ignoring this
    booking). If the room is still free, the stay is confirmed. If not, the full amount is refunded automatically,
    the booking is `cancelled` and a `reservation.refunded` notification is queued. A paid guest is never left
    without a room, and a room is never sold twice.
11. **Capture.** Automatic capture must be switched on in the Razorpay Dashboard. A payment that is authorized but
    not captured is never treated as paid; the reconciliation job flags it for staff.
12. **Cancellation and refunds.** Only staff cancel, from the request's detail panel. The suggested refund comes from
    `settings.refundRules` (default: 100% when cancelled 7+ days before arrival, 50% at 2–6 days, 0% within 2 days).
    These defaults are placeholders the hotel must confirm (`refundRulesConfirmed`). Staff can change the amount
    (0 up to what was paid and not yet refunded). The refund is made through the Razorpay API, and its status is
    updated from the `refund.processed` / `refund.failed` webhooks. Guests ask the hotel to cancel; `/track` and the
    policy page say how.
13. **Overbooking by staff.** Staff-added bookings, and changing a request's status to `confirmed`, also check
    availability. When rooms are short, the server answers 409 with `overbooked: true`. Staff can send the change
    again with `allowOverbook: true`, which is recorded in the activity log.
14. **Notifications.** Outbox rows gain a `kind`: `requested`, `confirmed` or `refunded`. Existing rows are
    `requested`, and their id stays the booking id. New kinds use `bookingId + ":" + kind` as their id, so each kind
    is queued at most once per booking. A hold queues nothing until it is paid.
15. **Storage.** Production uses Postgres (the build already requires it). A hold is one non-interactive
    `sql.transaction([...])`: a per-room `pg_advisory_xact_lock`, then a guarded `INSERT … SELECT … WHERE` the
    minimum free units over the stay's nights is at least `roomsRequested`. The JSON store applies the same rule in
    its synchronous read-modify-write, which is enough for one process (development and E2E tests).
16. **Razorpay API.** Called with plain `fetch` and Basic auth (no SDK). `RAZORPAY_API_BASE` exists only so E2E
    tests can point at a local stub. The build fails in production when it is set to anything other than
    `https://api.razorpay.com`.
17. **Reconciliation.** The existing cron route (every 10 minutes) also handles expired holds. For a hold more than
    30 minutes past expiry, it first asks Razorpay for the order's payments. A captured payment goes to
    `recordPayment()`; otherwise the booking becomes `paymentStatus: "expired"`.
18. **Webhook duplicates.** The `x-razorpay-event-id` header is stored in `payment_webhook_events`. A repeated event
    answers 200 and changes nothing.
19. **Guest pages.**
    - `/book` for rooms becomes: search dates → choose a room type with its full price → guest details → pay →
      confirmed receipt.
    - `/track` shows the payment and confirmation state.
    - New `/terms` and `/cancellation-refund` pages (Razorpay's website review needs them).
    - The privacy notice names Razorpay as a payment processor.
    - "No payment is taken" wording stays only on events, dining and the request fallback.
20. **Admin.**
    - Room Types gains inventory, maximum guests, base and weekend rates.
    - A new **Rates & availability** section: a month grid per room type showing free/total and the rate for each
      night, where staff add and remove blocks and rate overrides.
    - The request table and detail show payment state, amount paid and refunds, with a cancel-and-refund dialog.
    - Setup shows whether Razorpay is configured (test or live mode).
    - Analytics shows amounts paid and refunded per month.

## Non-goals

Online travel agency or channel manager sync. GST tax invoices: the hotel issues these from its own billing at
check-out; the website issues a payment receipt. Guests cancelling online. Extra-guest pricing. Currencies other than
INR. Paying online for events or dining. Saved cards.

## Hotel inputs (each has a shipped default so work is never blocked)

| Input | Default until the hotel decides |
|---|---|
| Rooms of each type, guests per room | Not bookable online (`inventory` 0) |
| Base, weekend and seasonal rates | Not bookable online (`baseRate` 0) |
| Full payment or deposit | Full payment |
| GST rates | 5% up to ₹7,500, 18% above, with a launch-checklist warning |
| Cancellation and refund rules | 100% at 7+ days, 50% at 2–6 days, 0% within 2 days, with a warning |
| Hold time | 15 minutes |
| Razorpay: developer access, test keys, domain approved, auto-capture on | Online booking switch stays off |
