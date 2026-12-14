"use client";
import "./app.css";
import { SITE_CONFIG } from "@/lib/config";
import { telHref } from "@/lib/contact";

/** Shown only if the root layout itself fails: a plain page with a retry and the hotel's number. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const tel = telHref(SITE_CONFIG.contact.phone);
  return (
    <html lang="en">
      <body className="night">
        {/* A small entrance (motion.css .m-enter): the message, then the ways forward, rise in turn. */}
        <main className="wrap message-page" style={{ paddingBlock: "96px" }}>
          <h1 className="m-enter">The hotel&apos;s website didn&apos;t load.</h1>
          <p className="m-enter [--enter-i:1]">Try again in a moment, or reach the hotel directly.</p>
          <div className="actions m-enter [--enter-i:2]">
            <button className="btn btn-solid" type="button" onClick={reset}>
              Try again
            </button>
            {tel && (
              <a className="btn btn-line" href={tel}>
                Call {SITE_CONFIG.contact.phone}
              </a>
            )}
          </div>
        </main>
      </body>
    </html>
  );
}
