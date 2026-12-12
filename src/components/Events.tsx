import Image from "next/image";
import Link from "next/link";
import { PHOTOS } from "@/lib/config";
import Icon from "@/components/Icon";

const photo = PHOTOS.banquet;

// The home page's introduction to the halls. The halls and packages have their own pages under /celebrations.
export default function Events() {
  return (
    <section id="events">
      <div className="wrap events">
        <div>
          <h2>Banquet halls</h2>
          <p style={{ marginTop: 24 }}>
            Two halls for weddings, receptions, corporate events and family functions: one on the fourth floor for up to
            300 guests, and one on the lower level for up to 150. Both come with in-house catering, AV equipment and
            dedicated event coordination.
          </p>
          <p>Share your date and guest count and the team will come back with availability.</p>
          <Link className="btn btn-solid" href="/book?type=banquet" data-reserve-cta>
            Enquire about events
          </Link>
        </div>
        <div className="media">
          <Image src={photo.src} alt={photo.caption} width={600} height={450} loading="lazy" />
          {photo.sample && <span className="chip">Representative photo</span>}
        </div>
      </div>
      <div className="wrap section-action">
        <Link className="text-action" href="/celebrations">
          Explore our halls and packages <Icon name="arrow-right" position="end" />
        </Link>
      </div>
    </section>
  );
}
