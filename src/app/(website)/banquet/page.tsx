import Image from "next/image";
import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import PageIntro from "@/components/layout/PageIntro";
import BookingWays, { BANQUET_REQUEST } from "@/components/booking/BookingWays";
import { Section, Container, SectionHeader } from "@/components/ui/section";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBanquetPackages, getHalls } from "@/lib/db";
import { PHOTOS } from "@/lib/config";
import { hallFacts } from "@/lib/hotel-content";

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

export default async function BanquetPage() {
  const [allHalls, allPackages] = await Promise.all([getHalls(), getBanquetPackages()]);
  const halls = allHalls.filter(h => h.active),
    packages = allPackages.filter(p => p.active);
  return (
    <InteriorShell
      reserve={BANQUET_REQUEST}
      whatsappText="Hello, I'd like to ask about a banquet at Hotel Ganga Imperial."
      footerInvite={false}
    >
      <PageIntro
        title="Weddings and banquets in Sarnath, Varanasi"
        aside={
          // The photo's own size (380px) at most: beside the heading from 601px (240px on tablets), above it on phones.
          <figure className="relative w-full max-w-95 overflow-hidden rounded-sm bg-band sm:w-60 md:w-95 [&_img]:h-auto [&_img]:w-full">
            <Image
              src={photo.src}
              alt={photo.caption}
              width={380}
              height={285}
              sizes="(max-width: 600px) 100vw, (max-width: 900px) 240px, 380px"
              preload
            />
            {photo.sample && (
              <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                Representative photo
              </Badge>
            )}
          </figure>
        }
      >
        <p>
          Weddings, receptions, corporate events and family functions, with{" "}
          {halls.length > 1 ? "banquet and marriage halls" : "a banquet and marriage hall"}, in-house catering and rooms
          for your guests in the same building. Send us your date and guest count, and we will check availability and
          reply with a quote.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-base">
          <Button asChild>
            <Link href={BANQUET_REQUEST.href} data-reserve-cta>
              {BANQUET_REQUEST.label}
            </Link>
          </Button>
          <Button asChild variant="link">
            <a href="#book">Prefer to call or WhatsApp?</a>
          </Button>
        </div>
      </PageIntro>

      {halls.length > 0 && (
        <Section aria-labelledby="halls-heading">
          <Container>
            <SectionHeader>
              <h2 id="halls-heading">Our banquet halls</h2>
            </SectionHeader>
            {/* Two halls side by side from 601px; an odd last hall spans the row instead of sitting alone. Motion: the
                cards rise in turn; on hover or keyboard focus a card lifts and its border warms to brass, except the
                indigo accent along its top (important, so it holds against .m-lift's border colour). */}
            <div
              className="grid gap-6 sm:grid-cols-2 sm:[&>:last-child:nth-child(odd)]:col-span-2"
              data-reveal-group="up"
            >
              {halls.map(hall => {
                const facts = hallFacts({ ...hall, area: "" });
                return (
                  <article key={hall.id} className="group grid" aria-labelledby={"hall-" + hall.slug}>
                    <Card className="m-lift gap-4 border-t-2 border-t-brand! p-6 md:p-8">
                      <h3 id={"hall-" + hall.slug} className="text-xl">
                        {hall.name}
                      </h3>
                      {facts.length > 0 && (
                        <dl className="flex flex-wrap gap-x-8 gap-y-3">
                          {facts.map(([label, value]) => (
                            <div key={label}>
                              <dt className="text-xs text-muted-foreground">{label}</dt>
                              <dd className="font-semibold">{value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      {hall.description && <p className="m-0 text-sm text-muted-foreground">{hall.description}</p>}
                      {/* On the card's bottom edge, so the buttons of a row of cards line up. */}
                      <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
                        <Button asChild variant="outline">
                          <Link href={"/book?type=banquet&hall=" + encodeURIComponent(hall.slug)}>
                            Enquire about this hall<span className="sr-only">: {hall.name}</span>
                          </Link>
                        </Button>
                        <Button asChild variant="link">
                          <Link href={"/banquet/halls/" + hall.slug}>
                            Hall details<span className="sr-only"> for {hall.name}</span>
                          </Link>
                        </Button>
                      </div>
                    </Card>
                  </article>
                );
              })}
            </div>
          </Container>
        </Section>
      )}

      {packages.length > 0 && (
        <Section band aria-labelledby="packages-heading">
          <Container>
            <SectionHeader>
              <h2 id="packages-heading">Banquet packages</h2>
              <p>
                Choose a package that suits your guest count as a starting point, and we will go through the details
                with you.
              </p>
            </SectionHeader>
            {/* Motion: the ledger's rows drift in from the left one after another; the note and link follow. */}
            <ul className="mb-4 list-none divide-y border-y" data-reveal-group="left">
              {packages.map(p => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 py-4">
                  <span className="grid">
                    <strong className="font-heading text-lg font-normal">{p.name}</strong>
                    {p.capacity && <small className="text-sm text-muted-foreground">{p.capacity}</small>}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-lg">
                    <span className="num">{p.price || "Price on request"}</span>
                    {p.sample && <Badge variant="sample">{p.price ? "Example price" : "Example package"}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mb-4 text-sm text-muted-foreground" data-reveal="fade">
              Indicative prices, before GST. We confirm the final price in our quote.
            </p>
            <Button asChild variant="link" data-reveal="fade">
              <Link href="/banquet/packages">Compare all packages</Link>
            </Button>
          </Container>
        </Section>
      )}

      <Section aria-labelledby="steps-heading">
        <Container>
          <SectionHeader>
            <h2 id="steps-heading">How a banquet request works</h2>
          </SectionHeader>
          {/* A real sequence, so it is numbered. Each step is a three-row subgrid (number, title, text), so the
              texts start level even when one title wraps. Motion: the steps rise in order, spaced wider than a
              grid's stagger so the sequence reads 1, 2, 3. */}
          <ol className="grid list-none gap-8 [counter-reset:step] md:grid-cols-3" data-reveal-group="up">
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                data-reveal-delay={i * 140}
                className="row-span-3 grid grid-rows-subgrid gap-y-0 border-t-2 border-t-brand pt-4 [counter-increment:step] before:mb-3 before:font-heading before:text-3xl before:leading-none before:text-brand before:content-[counter(step)]"
              >
                <h3 className="mb-2">{step.title}</h3>
                <p className="m-0 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <BookingWays
        heading="Enquire about your event"
        lead="Choose whichever way suits you. We will check availability for your date and reply with a quote. Nothing is reserved until we have agreed the details with you, and nothing is paid online."
        ready={[
          "The date of your event",
          "Your approximate number of guests",
          "The occasion",
          "A hall or package, if you have one in mind",
        ]}
        request={{
          ...BANQUET_REQUEST,
          text: "Share your date and number of guests, and choose a hall or package if you have one in mind. We will reply by phone, WhatsApp or email.",
        }}
        whatsappText="Hello, I'd like to ask about a banquet at Hotel Ganga Imperial."
      />
    </InteriorShell>
  );
}
