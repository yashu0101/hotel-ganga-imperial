import Image from "next/image";
import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import Rooms, { roomImageLabel } from "@/components/Rooms";
import { getRooms } from "@/lib/db";
import { rateParts } from "@/lib/reservation";
import { REQUEST_COPY } from "@/lib/request-copy";

export const revalidate = 300;
export const metadata = {
  ...canonical("/rooms"),
  title: "Rooms and suites in Sarnath, Varanasi | Hotel Ganga Imperial",
  description:
    "Compare Hotel Ganga Imperial's rooms and suites in Sarnath, Varanasi: what each includes and indicative nightly rates. Send a request; the hotel confirms your room and rate.",
};

// Comparison columns appear only once at least one room has an approved value for them.
const COMPARE_COLUMNS = [
  ["size", "Room size"],
  ["bed", "Bed"],
  ["occupancy", "Occupancy"],
] as const;

export default async function RoomsPage() {
  const rooms = (await getRooms()).filter(r => !r.hidden);
  const columns = COMPARE_COLUMNS.filter(([key]) => rooms.some(r => r[key]?.trim()));
  return (
    <InteriorShell>
      <PageIntro title="Rooms and suites in Sarnath">
        <p>
          What each room includes, with the rooftop pool and Re-Treat restaurant for every guest.{" "}
          {REQUEST_COPY.ratesNote}
        </p>
      </PageIntro>
      <Rooms rooms={rooms} />
      {/* A comparison only helps once there is something to compare beyond the rate. */}
      {columns.length > 0 && (
        <section className="section section-band compare" aria-labelledby="compare-heading">
          <div className="wrap">
            <div className="section-head">
              <h2 id="compare-heading">Compare the rooms</h2>
            </div>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Room comparison table">
              <table className="compare-table">
                <caption className="sr-only">Rooms compared by approved facts and indicative nightly rate</caption>
                <thead>
                  <tr>
                    <th scope="col">Room</th>
                    {columns.map(([key, label]) => (
                      <th key={key} scope="col">
                        {label}
                      </th>
                    ))}
                    <th scope="col">Per night + GST</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map(r => {
                    const label = roomImageLabel(r);
                    const rates = rateParts(r);
                    return (
                      <tr key={r.slug}>
                        <th scope="row">
                          <Link href={"/rooms/" + r.slug} className="compare-room">
                            <Image src={r.image} alt="" width={96} height={64} />
                            <span>
                              {r.name}
                              {label && <span className="sample-label">{label}</span>}
                            </span>
                          </Link>
                        </th>
                        {columns.map(([key]) => (
                          <td key={key}>{r[key]?.trim() || "Ask the hotel"}</td>
                        ))}
                        <td className="num">
                          {rates.length ? rates.map(part => <span key={part}>{part}</span>) : "On request"}
                          {r.sampleRate && <span className="sample-label">Sample rate</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </InteriorShell>
  );
}
