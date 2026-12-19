"use client";
import Link from "next/link";
import HeaderBar from "@/components/layout/HeaderBar";
import MobileBar from "@/components/layout/MobileBar";
import { ROOM_REQUEST } from "@/lib/navigation";
import { SITE_CONFIG } from "@/lib/config";
import { telHref } from "@/lib/contact";

/** A page failed to load: keep the navbar and every way to reach the hotel, and offer to try again. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const tel = telHref(SITE_CONFIG.contact.phone);
  return (
    <>
      {/* No storage read here: Rooms and Banquet are plain links on this page. */}
      <HeaderBar />
      {/* A small entrance (motion.css .m-enter): the message, then the ways forward, rise in turn. */}
      <main id="main" className="wrap page-intro message-page">
        <h1 className="m-enter">Sorry, this page didn&apos;t load</h1>
        <p className="lede m-enter [--enter-i:1]">
          There may be a brief problem with your connection or our website. Please try again, or contact us directly.
        </p>
        <div className="actions m-enter [--enter-i:2]">
          <button className="btn btn-solid" type="button" onClick={reset} data-reserve-cta>
            Try again
          </button>
          {tel && (
            <a className="btn btn-line" href={tel}>
              Call {SITE_CONFIG.contact.phone}
            </a>
          )}
          <Link className="text-link" href="/">
            Back to the home page
          </Link>
        </div>
      </main>
      <MobileBar reserve={ROOM_REQUEST} />
    </>
  );
}
