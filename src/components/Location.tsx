import { LANDMARKS, SITE_CONFIG, UNESCO_SARNATH_URL } from "@/lib/config";
import Icon, { NewTabNote } from "@/components/Icon";

/** Approximate distances to the places guests come for, shared by the home page and /contact. */
export function Distances({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="distances">
      <Heading>Approximate distances by road</Heading>
      <dl>
        {LANDMARKS.map(place => (
          <div key={place.name}>
            <dt>{place.name}</dt>
            <dd className="num">about {place.distance}</dd>
          </div>
        ))}
      </dl>
      <p className="note">Estimates, not checked travel times. Ask the hotel about airport and station transfers.</p>
    </div>
  );
}

/** Home page: where the hotel is, before anything else about it. */
export default function Location() {
  const c = SITE_CONFIG.contact;
  return (
    <section className="section location" id="location" aria-labelledby="location-heading">
      <div className="wrap location-grid">
        <div>
          <div className="section-head">
            <h2 id="location-heading">Sarnath on your doorstep, Varanasi within reach</h2>
            <p>
              The hotel is in Ledhupur, Sarnath, a short drive from the ancient Buddhist site where the Buddha first
              taught, now{" "}
              <a href={UNESCO_SARNATH_URL} target="_blank" rel="noreferrer">
                a UNESCO World Heritage Site
                <NewTabNote />
              </a>
              . The ghats and temples of Varanasi are across the city.
            </p>
          </div>
          {c.address && <address className="location-address">{c.address}</address>}
          {c.mapEmbedUrl && (
            <a className="btn btn-line" href={c.mapEmbedUrl} target="_blank" rel="noreferrer">
              <Icon name="pin" position="start" />
              Get directions
              <NewTabNote />
            </a>
          )}
        </div>
        <Distances />
      </div>
    </section>
  );
}
