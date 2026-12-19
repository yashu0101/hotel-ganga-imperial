import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import RoomCollection from "@/components/rooms/RoomCollection";
import { roomImageLabel } from "@/components/rooms/RoomRate";
import RoomsHero from "@/components/rooms/RoomsHero";
import { Badge } from "@/components/ui/badge";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getRooms } from "@/lib/db";
import { rateParts } from "@/lib/reservation";
import type { Room } from "@/lib/types";

export const revalidate = 300;
export const metadata = {
  ...canonical("/rooms"),
  title: "Rooms and suites in Sarnath, Varanasi | Hotel Ganga Imperial",
  description:
    "Rooms at Hotel Ganga Imperial, Sarnath, Varanasi: what each includes, with indicative nightly rates before GST. Send a request and we confirm availability.",
};

// Comparison columns appear only once at least one room has an approved value for them.
const COMPARE_COLUMNS = [
  ["size", "Room size"],
  ["bed", "Bed"],
  ["occupancy", "Occupancy"],
] as const;

/** A room's rates, one per line, and its "Example rate" label until the hotel approves the rate. */
function CompareRate({ room }: { room: Room }) {
  const rates = rateParts(room);
  return (
    <div className="flex flex-col items-start gap-1">
      {rates.length ? rates.map(part => <span key={part}>{part}</span>) : "Rate on request"}
      {room.sampleRate && <Badge variant="sample">Example rate</Badge>}
    </div>
  );
}

export default async function RoomsPage() {
  const rooms = (await getRooms()).filter(r => !r.hidden);
  const columns = COMPARE_COLUMNS.filter(([key]) => rooms.some(r => r[key]?.trim()));
  const rateHeading = "Per night + GST";
  return (
    // The page opens on a photo, under the clear navbar (as the home page does).
    <InteriorShell overlay footerInvite="request">
      <RoomsHero rooms={rooms} />
      {/* The filter bar sticks while the list is on screen, so it sits at the top of the list's section. */}
      <section id="rooms" aria-labelledby="rooms-heading" className="pb-section">
        <h2 id="rooms-heading" className="sr-only">
          Our rooms
        </h2>
        <RoomCollection rooms={rooms} />
      </section>
      {/* A comparison only helps once there is something to compare beyond the rate. */}
      {columns.length > 0 && (
        <Section band aria-labelledby="compare-heading">
          <Container>
            <SectionHeader>
              <h2 id="compare-heading">Compare the rooms</h2>
            </SectionHeader>

            {/* From 601px: a table. Cells wrap rather than scroll; the thumbnails join it from 901px. Motion: the table
                rises as one panel, so its rows never shift against each other while they are read. */}
            <div className="rounded-sm border bg-card max-sm:hidden" data-reveal="up">
              <Table className="border-collapse">
                <TableCaption className="sr-only">
                  Our room types compared, with indicative rates per night before GST
                </TableCaption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead
                      scope="col"
                      className="h-auto px-4 py-3 font-label text-xs font-semibold text-muted-foreground"
                    >
                      Room
                    </TableHead>
                    {columns.map(([key, label]) => (
                      <TableHead
                        key={key}
                        scope="col"
                        className="h-auto px-4 py-3 font-label text-xs font-semibold whitespace-normal text-muted-foreground"
                      >
                        {label}
                      </TableHead>
                    ))}
                    <TableHead
                      scope="col"
                      className="h-auto px-4 py-3 font-label text-xs font-semibold text-muted-foreground"
                    >
                      {rateHeading}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rooms.map(r => {
                    const label = roomImageLabel(r);
                    return (
                      <TableRow key={r.slug}>
                        <TableHead scope="row" className="h-auto px-4 py-3 whitespace-normal">
                          <div className="flex items-center gap-3">
                            <Image
                              src={r.image}
                              alt=""
                              width={96}
                              height={64}
                              className="h-16 w-24 shrink-0 object-cover max-md:hidden"
                            />
                            <div className="grid justify-items-start gap-1">
                              <Link href={"/rooms/" + r.slug} className="font-semibold">
                                {r.name}
                              </Link>
                              {/* The thumbnail's disclosure, shown with it. */}
                              {label && (
                                <Badge variant="sample" className="max-md:hidden">
                                  {label}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableHead>
                        {columns.map(([key]) => (
                          <TableCell key={key} className="px-4 py-3 whitespace-normal">
                            {r[key]?.trim() || "Ask us"}
                          </TableCell>
                        ))}
                        <TableCell className="num px-4 py-3">
                          <CompareRate room={r} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Up to 600px: one card per room, its facts as label and value rows. Each card rises in turn. */}
            <ul className="grid list-none gap-4 sm:hidden" aria-label="Room comparison" data-reveal-group="up">
              {rooms.map(r => (
                <li key={r.slug} className="rounded-sm border bg-card p-4">
                  <h3 className="text-lg">
                    <Link href={"/rooms/" + r.slug}>{r.name}</Link>
                  </h3>
                  <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                    {columns.map(([key, label]) => (
                      <Fragment key={key}>
                        <dt className="font-label font-semibold text-muted-foreground">{label}</dt>
                        <dd>{r[key]?.trim() || "Ask us"}</dd>
                      </Fragment>
                    ))}
                    <dt className="font-label font-semibold text-muted-foreground">{rateHeading}</dt>
                    <dd className="num">
                      <CompareRate room={r} />
                    </dd>
                  </dl>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      )}
    </InteriorShell>
  );
}
