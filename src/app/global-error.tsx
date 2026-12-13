"use client";
import "./globals.css";
import { SITE_CONFIG } from "@/lib/config";
import { telHref } from "@/lib/contact";

/** Shown only if the root layout itself fails: a plain page with a retry and the hotel's number. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const tel = telHref(SITE_CONFIG.contact.phone);
  return (
    <html lang="en">
      <body className="night">
        <main className="wrap message-page" style={{ paddingBlock: "96px" }}>
          <h1>The hotel&apos;s website didn&apos;t load.</h1>
          <p>Try again in a moment, or reach the hotel directly.</p>
          <div className="actions">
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
