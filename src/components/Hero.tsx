import Image from "next/image";
import Link from "next/link";
import StayBar from "@/components/StayBar";
import { HOTEL_TAGLINE, PHOTOS, RESTAURANT_NAME } from "@/lib/config";
import { nightlyRate } from "@/lib/reservation";
import type { Room } from "@/lib/types";

const COUNTS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** Lowest approved nightly rate among the rooms ("" when none): sample rates are never quoted as a "from" price. */
export function lowestRate(rooms: Room[]): string {
  const rates = rooms
    .filter(room => !room.sampleRate)
    .map(room => nightlyRate(room.rate))
    .filter((rate): rate is number => rate !== null);
  return rates.length ? `₹${Math.min(...rates).toLocaleString("en-IN")}` : "";
}

/** "A, B and C". */
const listed = (items: string[]) =>
  items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];

/**
 * The first screen: where the hotel is, what it offers and from what price, all from approved data, over the real
 * night photograph of the facade. The dates bar sits across the hero's lower edge.
 */
export default function Hero({
  rooms,
  hallCount,
  times,
}: {
  rooms: Room[];
  hallCount: number;
  times: { checkIn: string; checkOut: string; restaurant: string };
}) {
  const from = lowestRate(rooms);
  const count = COUNTS[rooms.length] ?? String(rooms.length);
  const offer = [
    rooms.length
      ? `${count} room type${rooms.length === 1 ? "" : "s"}${from ? ` from ${from} a night + GST` : ""}`
      : "Comfortable rooms",
    "a rooftop swimming pool",
    `the ${RESTAURANT_NAME} restaurant`,
    ...(hallCount > 1 ? ["banquet halls for weddings and events"] : hallCount === 1 ? ["a banquet hall"] : []),
  ];
  const facts = (
    [
      ["Check-in", times.checkIn],
      ["Check-out", times.checkOut],
      [RESTAURANT_NAME, times.restaurant],
    ] as const
  ).filter(([, value]) => value.trim());
  return (
    <section className="hero night" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p className="hero-place">Sarnath, Varanasi</p>
          <h1 id="hero-title">A warmer welcome in Sarnath.</h1>
          <p className="hero-lede">{listed(offer)}.</p>
          {facts.length > 0 && (
            <dl className="hero-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className="num">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="hero-tagline">{HOTEL_TAGLINE}</p>
        </div>
        <figure className="hero-photo photo">
          <Image
            src={PHOTOS.exterior.src}
            alt="Hotel Ganga Imperial at night, its name lit in brass letters above the entrance"
            fill
            sizes="(max-width:900px) 100vw, 58vw"
            preload
            loading="eager"
          />
        </figure>
      </div>
      <div className="wrap hero-bar">
        <StayBar />
        <Link className="text-link hero-rooms-link" href="/rooms">
          See the rooms
        </Link>
      </div>
    </section>
  );
}
