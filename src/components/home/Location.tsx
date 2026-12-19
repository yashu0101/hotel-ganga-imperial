import { LANDMARKS, SITE_CONFIG, UNESCO_SARNATH_URL } from "@/lib/config";
import Icon, { NewTabNote } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container, Section, SectionHeader } from "@/components/ui/section";

/**
 * Approximate distances to the places guests come for, shared by the home page and /contact. Unboxed: the home page
 * puts it in a card, /contact inside its "Find the hotel" card. No reveal of its own, so either page can reveal the
 * card around it: when that card is revealed its rows follow in turn (`.distances`, motion.css block 7). On hover a
 * champagne hairline draws under a row.
 */
export function Distances({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div>
      <Heading className="mb-4 text-lg leading-tight">Approximate distances by road</Heading>
      <dl className="distances">
        {LANDMARKS.map(place => (
          <div key={place.name} className="m-rule relative flex items-baseline justify-between gap-4 border-b py-3">
            <dt className="min-w-0">{place.name}</dt>
            <dd className="num shrink-0 text-right">about {place.distance}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 mb-0 text-xs text-muted-foreground">
        Distances are approximate. Please ask us about getting here from the airport or railway station.
      </p>
    </div>
  );
}

/** Home page: where the hotel is, the last section before the footer. */
export default function Location() {
  const c = SITE_CONFIG.contact;
  return (
    <Section id="location" aria-labelledby="location-heading">
      <Container className="grid items-start gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-12">
        <div>
          <SectionHeader className="mb-8">
            <h2 id="location-heading">Sarnath on your doorstep, Varanasi within reach</h2>
            <p>
              We are in Ledhupur, Sarnath, a short drive from the ancient Buddhist site where the Buddha first taught,
              now{" "}
              <a href={UNESCO_SARNATH_URL} target="_blank" rel="noreferrer">
                a UNESCO World Heritage Site
                <NewTabNote />
              </a>
              . The ghats and temples of Varanasi are across the city.
            </p>
          </SectionHeader>
          {c.address && (
            <address data-reveal="up" className="mb-6 max-w-[40ch] text-muted-foreground">
              {c.address}
            </address>
          )}
          {c.mapEmbedUrl && (
            <Button asChild variant="outline" data-reveal="up">
              <a href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
                <Icon name="pin" />
                Get directions
                <NewTabNote />
              </a>
            </Button>
          )}
        </div>
        {/* Glides in from the right beside the text; its distances follow one by one. */}
        <Card data-reveal="right" className="gap-0 border-t-2 border-t-brand p-4 sm:p-6 md:p-8">
          <Distances />
        </Card>
      </Container>
    </Section>
  );
}
