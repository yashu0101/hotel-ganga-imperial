import Image from "next/image";
import { PHOTOS } from "@/lib/config";

/**
 * The hotel's facilities, in one list shared by the home page, room pages and the Hotel structured data (seo.ts),
 * so they never disagree. Icons are 32px line drawings.
 */
export const FACILITIES = [
  {
    icon: "M3 20c3 0 3 2 6.5 2s3.5-2 6.5-2 3 2 6.5 2 3.5-2 6.5-2M3 26c3 0 3 2 6.5 2s3.5-2 6.5-2 3 2 6.5 2 3.5-2 6.5-2M10 18V6a2 2 0 0 1 4 0M18 18V6a2 2 0 0 1 4 0M10 10h8M10 14h8",
    label: "Rooftop swimming pool",
  },
  {
    icon: "M16 26c-6-3-9-7-9-11 3 0 6 2 9 6 3-4 6-6 9-6 0 4-3 8-9 11zM16 21c-2-4-2-9 0-13 2 4 2 9 0 13z",
    label: "Spa",
  },
  { icon: "M3 16h26M7 10v12M11 8v16M21 8v16M25 10v12", label: "Gym" },
  {
    icon: "M5 24v-8a3 3 0 0 1 6 0v3h10v-3a3 3 0 0 1 6 0v8zM8 24v3M24 24v3M11 19V12a5 5 0 0 1 10 0v7",
    label: "Club lounge",
  },
  { icon: "M16 3v4M10 7h12l-2 5h-8zM8 28V16h16v12M5 28h22M12 20h8", label: "Banquet halls" },
  { icon: "M12 12a7 7 0 1 0 0 .1M17 17l9 9M24 6a2 2 0 1 0 0 .1", label: "Table tennis" },
  {
    icon: "M3 12a19 19 0 0 1 26 0M7 16.5a13 13 0 0 1 18 0M11 21a7 7 0 0 1 10 0",
    label: "High-speed Wi-Fi",
    circle: true,
  },
  { icon: "M18 3L8 18h7l-2 11 11-16h-7z", label: "Power backup" },
  { icon: "M16 3l10 4v8c0 7-4 11-10 14C10 26 6 22 6 15V7zM12 16l3 3 6-6", label: "24/7 security" },
] as const;

export function FacilityList({ className = "facility-list" }: { className?: string }) {
  return (
    <ul className={className}>
      {FACILITIES.map(f => (
        <li key={f.label}>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d={f.icon} />
            {"circle" in f && <circle cx="16" cy="25" r="1.5" />}
          </svg>
          {f.label}
        </li>
      ))}
    </ul>
  );
}

const pool = PHOTOS.pool;

/** Home page: the pool, then everything else the hotel offers. Hours stay out until the hotel confirms them. */
export default function Facilities() {
  return (
    <section className="section facilities" id="facilities" aria-labelledby="facilities-heading">
      <div className="wrap facilities-grid">
        <figure className="facilities-photo photo">
          <Image src={pool.src} alt={pool.caption} width={520} height={465} sizes="(max-width:900px) 100vw, 40vw" />
          {pool.sample && <span className="chip">Representative photo</span>}
        </figure>
        <div>
          <div className="section-head">
            <h2 id="facilities-heading">A rooftop pool, a spa and a quiet lounge</h2>
            <p>Everything here is for hotel guests. Ask the hotel about opening times when you plan your stay.</p>
          </div>
          <FacilityList />
        </div>
      </div>
    </section>
  );
}
