"use client";
import Link from "next/link";
import Header from "@/components/Header";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="interior-page">
      <Header />
      <main className="wrap guide-page">
        <span className="eyebrow">LET US TRY THAT AGAIN</span>
        <h1>We could not load this page.</h1>
        <p>Your connection or the hotel service may be temporarily unavailable.</p>
        <div className="guide-actions">
          <button className="btn btn-solid" onClick={reset}>
            Try again
          </button>
          <Link href="/">Return to hotel</Link>
        </div>
      </main>
    </div>
  );
}
