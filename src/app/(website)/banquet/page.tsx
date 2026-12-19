import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import NightOpening, { OpeningLinkDown, OpeningPrint } from "@/components/layout/NightOpening";
import BookingWays, { BANQUET_REQUEST } from "@/components/booking/BookingWays";
import HallRow, { ARROW_LINK } from "@/components/banquet/HallRow";
import { Badge } from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import { Container, EditorialHeader, Section } from "@/components/ui/section";
import { getBanquetPackages, getHalls } from "@/lib/db";
import { PHOTOS } from "@/lib/config";
import { hallsLede } from "@/lib/venues";

// Halls (Admin → Halls) and packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;

// Title and description fit a search result (about 60 and 160 characters); each hall's capacity is on its own page.
export const metadata = {
  ...canonical("/banquet"),
  title: "Wedding and banquet halls in Sarnath | Hotel Ganga Imperial",
  description:
    "Banquet and marriage halls in Sarnath, Varanasi for weddings, receptions, corporate events and family functions. Compare halls and packages.",
};

// Reservations are requests: nothing is held until the guest and the hotel agree the details.
const STEPS = [
  {
    title: "Send your date and guest count",
    text: "Choose a hall or package, or pick “Not sure yet” and we will suggest one. Add the occasion and anything else we should know.",
  },
  {
    title: "We check your date and send a quote",
    text: "Our team checks which halls are free on your date and replies with the options, the price and what is included.",
  },
  {
    title: "You confirm with us directly",
    text: "Nothing is reserved until we have agreed the details with you. No payment is taken on this website.",
  },
];

const photo = PHOTOS.banquet;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * /banquet in the rooms pages' editorial style (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md): a night
 * opening with the banquet photo in its frame, the halls as numbered rows (HallRow, as the rooms are on /rooms), the
 * packages as a ledger, how a request works, and the closing band with every way to send one.
 */
export default async function BanquetPage() {
  const [allHalls, allPackages] = await Promise.all([getHalls(), getBanquetPackages()]);
  const halls = allHalls.filter(h => h.active),
    packages = allPackages.filter(p => p.active);
  return (
    // The page opens on its night panel, under the clear navbar (as /rooms does on its photo).
    <InteriorShell
      overlay
      reserve={BANQUET_REQUEST}
      whatsappText="Hello, I'd like to ask about a banquet at Hotel Ganga Imperial."
      footerInvite={false}
    >
      <NightOpening
        titleId="banquet-title"
        eyebrow="Celebrate with us"
        title={["Weddings and banquets", "in Sarnath, Varanasi"]}
        lede={hallsLede(halls) + " Send us your date and guest count, and we'll reply with a quote."}
        links={
          <>
            {halls.length > 0 && <OpeningLinkDown href="#halls">See the halls</OpeningLinkDown>}
            <a href="#book" className="text-sm text-foreground underline-offset-4">
              Prefer to call or WhatsApp?
            </a>
          </>
        }
        // The halls share this one representative photo: it is shown here, once, labelled.
        aside={
          <OpeningPrint
            src={photo.src}
            alt={photo.sample ? "Representative photo of a banquet hall laid for dinner" : photo.caption}
            label={photo.sample ? "Representative photo" : ""}
          />
        }
        backdrop={photo.src}
      />

      {halls.length > 0 && (
        <section id="halls" aria-labelledby="halls-heading" className="py-section">
          <Container>
            <EditorialHeader eyebrow="The halls" id="halls-heading" title="Our banquet halls" />
            <div className="grid gap-20 md:gap-28 lg:gap-40">
              {halls.map((hall, i) => (
                <HallRow key={hall.id} hall={hall} index={i} total={halls.length} />
              ))}
            </div>
            <p className="m-0 mt-20 max-w-[640px] text-sm text-muted-foreground md:mt-24" data-reveal="fade">
              We confirm the number of guests, seating layout and availability for your date when we reply.
            </p>
          </Container>
        </section>
      )}

      {packages.length > 0 && (
        <Section band aria-labelledby="packages-heading">
          <Container>
            <EditorialHeader eyebrow="Packages" id="packages-heading" title="Banquet packages">
              Choose a package that suits your guest count as a starting point, and we will go through the details with
              you.
            </EditorialHeader>
            {/* A ledger: number, name and guests, price. Motion: the rows drift up in turn; hover draws a champagne
                hairline along a row's rule. */}
            <ul className="m-0 list-none border-t p-0" data-reveal-group="up">
              {packages.map((p, i) => (
                <li
                  key={p.id}
                  className="m-rule relative grid grid-cols-[3rem_minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-3 border-b py-6 max-sm:grid-cols-[2.25rem_minmax(0,1fr)]"
                >
                  <span
                    aria-hidden="true"
                    className="num font-label text-xs font-semibold tracking-[0.14em] text-champagne-deep dark:text-champagne"
                  >
                    {pad(i + 1)}
                  </span>
                  <span className="grid gap-1">
                    <strong className="font-heading text-3xl font-normal">{p.name}</strong>
                    {p.capacity && (
                      <span className="font-heading text-base text-champagne-deep italic dark:text-champagne">
                        {p.capacity}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-center justify-end gap-2 max-sm:col-start-2 max-sm:justify-start">
                    {/* A price in the figures face, as a room's rate is; "Price on request" in the serif. */}
                    <span className={p.price ? "num font-heading text-xl" : "font-heading text-xl"}>
                      {p.price || "Price on request"}
                    </span>
                    {p.price && <small className="text-xs text-muted-foreground">+ GST</small>}
                    {p.sample && <Badge variant="sample">{p.price ? "Example price" : "Example package"}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
            <div
              className="mt-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 max-sm:flex-col max-sm:items-start"
              data-reveal="fade"
            >
              <p className="m-0 max-w-[60ch] text-sm text-muted-foreground">
                Indicative prices, before GST. We confirm the final price in our quote.
              </p>
              <Link href="/banquet/packages" className={ARROW_LINK}>
                Compare all packages
                <Icon name="arrow-right" className="m-nudge size-4" />
              </Link>
            </div>
          </Container>
        </Section>
      )}

      <Section aria-labelledby="steps-heading">
        <Container>
          <EditorialHeader eyebrow="How it works" id="steps-heading" title="How a banquet request works" />
          {/* A real sequence, so it is numbered. Each step is a three-row subgrid (number, title, text), so the texts
              start level even when one title wraps. Motion: the steps rise in order, spaced wider than a grid's
              stagger so the sequence reads 1, 2, 3. */}
          <ol className="m-0 grid list-none gap-10 p-0 md:grid-cols-3 md:gap-12" data-reveal-group="up">
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                data-reveal-delay={i * 140}
                className="row-span-3 grid grid-rows-subgrid gap-y-4 border-t pt-6"
              >
                <span
                  aria-hidden="true"
                  className="num font-heading text-6xl leading-none font-normal text-champagne-deep dark:text-champagne"
                >
                  {pad(i + 1)}
                </span>
                <h3 className="m-0 font-heading text-2xl font-normal">{step.title}</h3>
                <p className="m-0 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <BookingWays
        filled
        eyebrow="Your celebration in Sarnath"
        heading="Enquire about your event"
        lead="Choose whichever way suits you. We will check availability for your date and reply with a quote."
        ready={[
          "The date of your event",
          "Your approximate number of guests",
          "The occasion",
          "A hall or package, if you have one in mind",
        ]}
        request={BANQUET_REQUEST}
        whatsappText="Hello, I'd like to ask about a banquet at Hotel Ganga Imperial."
        note="Nothing is reserved until we have agreed the details with you, and nothing is paid online."
      />
    </InteriorShell>
  );
}
