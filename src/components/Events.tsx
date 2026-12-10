import Image from "next/image";
import { PHOTOS } from "@/lib/config";
import type { BanquetPackage } from "@/lib/types";
import Icon from "@/components/Icon";

const photo = PHOTOS.banquet;

// In preview mode (homepage) only the introduction is shown; /celebrations passes the packages.
export default function Events({ packages = [], preview = false }: { packages?: BanquetPackage[]; preview?: boolean }) {
  const active = packages.filter(p => p.active);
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
          <a className="btn btn-solid" href="/book?type=banquet">
            Enquire about events
          </a>
        </div>
        <div className="media">
          <Image src={photo.src} alt={photo.caption} width={600} height={450} loading={preview ? "lazy" : "eager"} />
          {photo.sample && <span className="chip">Representative photo</span>}
        </div>
      </div>

      {preview && (
        <div className="wrap section-action">
          <a className="text-action" href="/celebrations">
            Explore celebration packages <Icon name="arrow-right" position="end" />
          </a>
        </div>
      )}
      {!preview && active.length > 0 && (
        <div className="wrap">
          <div className="head" style={{ marginTop: 48 }}>
            <h2>Banquet Packages</h2>
            <p>Choose a package that fits your celebration. All packages include hall rental and coordination.</p>
          </div>
          <div className="banquet-grid">
            {active.map(pkg => (
              <div key={pkg.id} className="banquet-card">
                <div className="banquet-price">{pkg.price}</div>
                <h3>{pkg.name}</h3>
                <p className="banquet-cap">{pkg.capacity}</p>
                <p>{pkg.description}</p>
                {pkg.includes.length > 0 && (
                  <ul className="banquet-includes">
                    {pkg.includes.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
                <a
                  className="btn btn-solid"
                  href={"/book?type=banquet&package=" + encodeURIComponent("Banquet - " + pkg.name)}
                >
                  Enquire about events
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
