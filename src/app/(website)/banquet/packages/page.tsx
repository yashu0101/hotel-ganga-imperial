import Link from "next/link";
import { canonical } from "@/lib/seo";
import { cn } from "@/lib/utils";
import InteriorShell from "@/components/layout/InteriorShell";
import PageIntro from "@/components/layout/PageIntro";
import BreadcrumbJsonLd from "@/components/layout/BreadcrumbJsonLd";
import { BANQUET_REQUEST } from "@/components/booking/BookingWays";
import { Section, Container } from "@/components/ui/section";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBanquetPackages } from "@/lib/db";

// Packages (Admin → Banquet Packages): static, refreshed every 5 minutes and after edits.
export const revalidate = 300;
export const metadata = {
  ...canonical("/banquet/packages"),
  title: "Banquet packages in Sarnath, Varanasi | Hotel Ganga Imperial",
  description:
    "Compare banquet packages at Hotel Ganga Imperial, Sarnath: indicative prices, guest counts and inclusions. Send your date for availability and a quote.",
};

/**
 * Side by side from 1101px (one column below: a third of a narrower page is too tight for a package), three to a
 * row unless that would leave one package alone on the last row.
 */
const packageColumns = (count: number) => (count <= 2 || count % 3 === 1 ? "lg:grid-cols-2" : "lg:grid-cols-3");

export default async function PackagesPage() {
  const packages = (await getBanquetPackages()).filter(p => p.active);
  return (
    <InteriorShell reserve={BANQUET_REQUEST} footerInvite={false}>
      <BreadcrumbJsonLd
        items={[
          { name: "Banquet", path: "/banquet" },
          { name: "Banquet packages", path: "/banquet/packages" },
        ]}
      />
      <PageIntro title="Banquet packages" crumbs={[{ name: "Banquet", href: "/banquet" }]}>
        <p>
          Compare what each package includes and the guest count it suits. Choose one when you send your request, or
          send just your date and we will suggest the options that suit your event.
        </p>
      </PageIntro>

      <Section aria-label="Packages">
        <Container>
          {packages.length > 0 ? (
            // Each card is a six-row subgrid (name, guests, price, description, inclusions, button), so a row of
            // cards lines up its prices, "Included" lists and buttons whatever their lengths. Motion: the cards rise
            // in turn; on hover or keyboard focus a card lifts and its border warms to brass, except the brass accent
            // along its top, which keeps its full colour (important, so it holds against .m-lift's border colour).
            <div className={cn("grid gap-6", packageColumns(packages.length))} data-reveal-group="up">
              {packages.map(p => (
                <article
                  key={p.id}
                  className="group row-span-6 grid grid-rows-subgrid"
                  aria-labelledby={"package-" + p.id}
                >
                  <Card className="m-lift row-span-6 grid grid-rows-subgrid gap-3 border-t-2 border-t-brass! p-6 md:p-8">
                    <h2 id={"package-" + p.id} className="row-start-1 text-xl">
                      {p.name}
                    </h2>
                    {p.capacity && <p className="row-start-2 m-0 text-muted-foreground">{p.capacity}</p>}
                    <p className="row-start-3 m-0 grid gap-1">
                      <strong className="num text-xl">{p.price || "Price on request"}</strong>
                      {p.price ? (
                        <small className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          + GST, indicative
                          {p.sample && <Badge variant="sample">Example price</Badge>}
                        </small>
                      ) : (
                        // No price yet: an example package still says so, as its contents are not the hotel's.
                        p.sample && (
                          <small className="flex">
                            <Badge variant="sample">Example package</Badge>
                          </small>
                        )
                      )}
                    </p>
                    {p.description && <p className="row-start-4 m-0">{p.description}</p>}
                    {p.includes.length > 0 && (
                      <div className="row-start-5">
                        <h3
                          id={"package-includes-" + p.id}
                          className="mt-2 mb-3 font-label text-sm font-semibold text-muted-foreground"
                        >
                          Included
                        </h3>
                        <ul className="list-none" aria-labelledby={"package-includes-" + p.id}>
                          {p.includes.map((item, i) => (
                            // A diamond with the text hanging beside it, so a wrapped line stays clear of the bullet.
                            <li
                              key={i + "-" + item}
                              className="grid grid-cols-[5px_minmax(0,1fr)] gap-3 border-b py-2 before:mt-[0.6em] before:size-[5px] before:rotate-45 before:bg-brand before:content-['']"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="row-start-6 pt-2">
                      <Button asChild variant="outline" className="w-full sm:w-auto">
                        <Link href={"/book?type=banquet&package=" + encodeURIComponent("Banquet - " + p.name)}>
                          Enquire about this package<span className="sr-only">: {p.name}</span>
                        </Link>
                      </Button>
                    </div>
                  </Card>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-lg leading-normal text-muted-foreground">
              No packages are listed right now. Send us your date and guest count, and we will reply with options.
            </p>
          )}
          <p className="mt-6 mb-0 text-sm text-muted-foreground" data-reveal="fade">
            We confirm prices and inclusions in our quote.
          </p>
        </Container>
      </Section>

      {/* In the dark theme the page is the night colour too, so the panel gets a top edge to stand apart. Motion: the
          text drifts in from the left and the button from the right, meeting in the middle of the panel. */}
      <Section night aria-labelledby="unsure-heading" className="theme-dark:border-t theme-dark:border-night-line">
        <Container className="flex flex-wrap items-center justify-between gap-6">
          <div data-reveal="left">
            <h2 id="unsure-heading" className="text-2xl">
              Not sure which package?
            </h2>
            <p className="mt-2 mb-0 text-muted-foreground">
              Send us your date and guest count, and we will suggest the options that suit your event.
            </p>
          </div>
          <Button asChild data-reveal="right" data-reveal-delay="120">
            <Link href="/book?type=banquet" data-reserve-cta>
              Plan your banquet
            </Link>
          </Button>
        </Container>
      </Section>
    </InteriorShell>
  );
}
