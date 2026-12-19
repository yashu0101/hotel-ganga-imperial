import Link from "next/link";
import { canonical } from "@/lib/seo";
import InteriorShell from "@/components/layout/InteriorShell";
import BreadcrumbJsonLd from "@/components/layout/BreadcrumbJsonLd";
import ContactActions from "@/components/layout/ContactActions";
import InviteBand from "@/components/layout/InviteBand";
import NightOpening from "@/components/layout/NightOpening";
import { PageCrumbs } from "@/components/layout/PageIntro";
import { BANQUET_REQUEST } from "@/components/booking/BookingWays";
import { ARROW_LINK } from "@/components/banquet/HallRow";
import VenueGrid from "@/components/banquet/VenueGrid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { getBanquetPackages } from "@/lib/db";
import { cn } from "@/lib/utils";

// Packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/banquet/packages"),
  title: "Banquet packages in Sarnath, Varanasi | Hotel Ganga Imperial",
  description:
    "Compare banquet packages at Hotel Ganga Imperial, Sarnath: indicative prices, guest counts and inclusions. Send your date for availability and a quote.",
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Every active package in full, in the rooms pages' editorial style: the night opening with the breadcrumb, then one
 * numbered row per package (its name, guests, description, price and enquiry on the left, what it includes as an
 * icon grid on the right, one column on phones), and a closing band for guests who haven't chosen.
 */
export default async function PackagesPage() {
  const packages = (await getBanquetPackages()).filter(p => p.active);
  return (
    <InteriorShell overlay reserve={BANQUET_REQUEST} footerInvite={false}>
      <BreadcrumbJsonLd
        items={[
          { name: "Banquet", path: "/banquet" },
          { name: "Banquet packages", path: "/banquet/packages" },
        ]}
      />
      <NightOpening
        titleId="packages-title"
        crumbs={
          <PageCrumbs
            title="Banquet packages"
            crumbs={[{ name: "Banquet", href: "/banquet" }]}
            className="m-enter-fade mb-8"
          />
        }
        eyebrow="Celebrate with us"
        title={["Banquet", "packages"]}
        lede="Compare what each package includes and the guest count it suits. Choose one when you send your request, or send just your date and we will suggest the options that suit your event."
      />

      <section aria-label="Packages" className="py-section">
        <Container>
          {packages.length > 0 ? (
            <div className="grid gap-20 md:gap-28">
              {packages.map((p, i) => (
                <article
                  key={p.id}
                  aria-labelledby={"package-" + p.id}
                  className="group grid items-start gap-x-16 gap-y-10 border-t pt-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:pt-14"
                >
                  {/* Motion: the words rise as the row scrolls into view, then the inclusions one by one. */}
                  <div data-reveal="up" className="min-w-0">
                    <p
                      aria-hidden="true"
                      className="num m-0 mb-4 font-label text-xs font-semibold tracking-[0.14em] text-champagne-deep dark:text-champagne"
                    >
                      {pad(i + 1)} / {pad(packages.length)}
                    </p>
                    <h2 id={"package-" + p.id} className="m-0 font-heading text-5xl font-normal tracking-[-0.015em]">
                      {p.name}
                    </h2>
                    {p.capacity && (
                      <p className="m-0 mt-2 font-heading text-lg text-champagne-deep italic dark:text-champagne">
                        {p.capacity}
                      </p>
                    )}
                    {p.description && <p className="m-0 mt-5 text-muted-foreground">{p.description}</p>}
                    <div className="mt-6 grid gap-1 border-t pt-6">
                      <p className={cn("m-0 font-heading text-3xl leading-[1.35]", p.price && "num")}>
                        {p.price || "Price on request"}
                      </p>
                      {(p.price || p.sample) && (
                        <small className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          {p.price && "+ GST, indicative"}
                          {/* No price yet: an example package still says so, as its contents are not the hotel's. */}
                          {p.sample && <Badge variant="sample">{p.price ? "Example price" : "Example package"}</Badge>}
                        </small>
                      )}
                    </div>
                    <Link
                      href={"/book?type=banquet&package=" + encodeURIComponent("Banquet - " + p.name)}
                      className={ARROW_LINK + " mt-8"}
                    >
                      Enquire about this package<span className="sr-only">: {p.name}</span>
                      <Icon name="arrow-right" className="m-nudge size-4" />
                    </Link>
                  </div>
                  {p.includes.length > 0 && (
                    <div className="min-w-0">
                      <h3 className="eyebrow m-0 mb-1 text-muted-foreground" data-reveal="up">
                        Included
                      </h3>
                      <VenueGrid items={p.includes} label={"Included in the " + p.name} />
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="text-lg leading-normal text-muted-foreground">
              No packages are listed right now. Send us your date and guest count, and we will reply with options.
            </p>
          )}
          <p className="m-0 mt-16 text-sm text-muted-foreground" data-reveal="fade">
            We confirm prices and inclusions in our quote.
          </p>
        </Container>
      </section>

      <InviteBand
        headingId="unsure-heading"
        eyebrow="Your celebration in Sarnath"
        title="Not sure which package?"
        lede="Send us your date and guest count, and we will suggest the options that suit your event."
        note="Nothing is reserved until we have agreed the details with you, and nothing is paid online."
      >
        <Button asChild variant="cta" className="max-sm:w-full">
          <Link href={BANQUET_REQUEST.href} data-reserve-cta>
            {BANQUET_REQUEST.label}
            <Icon name="arrow-right" className="m-nudge" />
          </Link>
        </Button>
        <ContactActions
          message="Hello, I'd like to ask about a banquet at Hotel Ganga Imperial."
          className="justify-center gap-x-3 max-sm:flex-col"
        />
      </InviteBand>
    </InteriorShell>
  );
}
