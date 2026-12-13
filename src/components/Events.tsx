import Image from "next/image";
import Link from "next/link";
import Icon, { NewTabNote } from "@/components/Icon";
import { CELEBRATION_REQUEST } from "@/components/BookingWays";
import { PHOTOS, SITE_CONFIG } from "@/lib/config";
import { whatsappHref } from "@/lib/contact";
import { hallFacts } from "@/lib/hotel-content";
import type { Hall } from "@/lib/types";

const photo = PHOTOS.banquet;

/**
 * Home page: the banquet halls as staff list them (Admin → Halls), and the way to ask about an event. Halls are a
 * text list: they share one small sample photo, shown once beside it rather than repeated and enlarged.
 */
export default function Events({ halls }: { halls: Hall[] }) {
  const whatsapp = whatsappHref(
    SITE_CONFIG.contact.whatsapp,
    "Hello, I'd like to ask about a wedding or event at Hotel Ganga Imperial.",
  );
  return (
    <section className="section events night" id="events" aria-labelledby="events-heading">
      <div className="wrap events-grid">
        <div>
          <div className="section-head">
            <h2 id="events-heading">Weddings, receptions and family functions</h2>
            <p>
              {halls.length > 1 ? "Banquet halls" : "A banquet hall"} with in-house catering, and guest rooms for your
              family in the same building. Share your date and guest count, and the hotel replies with what&apos;s
              possible and a quote.
            </p>
          </div>
          {halls.length > 0 && (
            <ul className="hall-list">
              {halls.map(hall => {
                const facts = hallFacts(hall).map(([, value]) => value);
                return (
                  <li key={hall.id}>
                    <Link href={"/celebrations/halls/" + hall.slug}>
                      <span className="hall-list-name">{hall.name}</span>
                      {facts.length > 0 && <span className="hall-list-facts">{facts.join(", ")}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="actions">
            <Link className="btn btn-solid" href={CELEBRATION_REQUEST.href} data-reserve-cta>
              {CELEBRATION_REQUEST.label}
            </Link>
            {whatsapp && (
              <a className="btn btn-line" href={whatsapp} target="_blank" rel="noreferrer">
                <Icon name="chat" position="start" />
                Ask on WhatsApp
                <NewTabNote />
              </a>
            )}
            <Link className="text-link" href="/celebrations">
              Halls and packages
            </Link>
          </div>
        </div>
        <figure className="events-photo photo">
          <Image src={photo.src} alt={photo.caption} width={380} height={285} sizes="(max-width:600px) 100vw, 380px" />
          {photo.sample && <span className="chip">Representative photo</span>}
        </figure>
      </div>
    </section>
  );
}
