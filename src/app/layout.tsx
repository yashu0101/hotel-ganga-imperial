import type { Metadata } from "next";
import "./globals.css";
import "./site.css";
import "./pages.css";
import "./book.css";
import { Fraunces, Mulish } from "next/font/google";
import { AppProvider } from "@/lib/context";
import { HOTEL_TAGLINE } from "@/lib/config";

// Self-hosted by next/font: no third-party request, no layout shift while fonts load. Both carry ₹ (latin-ext).
// Fraunces' optical-size axis keeps it sturdy from card titles (~21px) to the hero (~66px).
const display = Fraunces({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-display",
});
const body = Mulish({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-body" });

// Runs before first paint: shows the theme the guest chose before, else the device setting (light when the device
// has none). Nothing is saved until the guest uses the theme switch. Plain ES5: it runs before any bundle loads.
const BEFORE_PAINT_SCRIPT = `(function () {
  var root = document.documentElement, theme = null;
  try {
    theme = localStorage.getItem("theme");
  } catch (e) {}
  if (theme !== "light" && theme !== "dark")
    theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
})();`;

const DESCRIPTION =
  "Hotel Ganga Imperial in Sarnath, Varanasi: four room types with indicative rates, a rooftop swimming pool, the Re-Treat restaurant and banquet halls for weddings and events.";

export const metadata: Metadata = {
  ...(process.env.NEXT_PUBLIC_SITE_URL ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL) } : {}),
  robots: { index: process.env.SITE_READY_FOR_INDEXING === "true", follow: true },
  openGraph: {
    title: "Hotel Ganga Imperial, Sarnath, Varanasi",
    description: HOTEL_TAGLINE + ". Rooms, a rooftop pool, dining and banquet halls in Sarnath.",
    ...(process.env.NEXT_PUBLIC_SITE_URL
      ? {
          images: [
            { url: "/images/og-image.jpg", width: 1200, height: 630, alt: "Hotel Ganga Imperial exterior at night" },
          ],
        }
      : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: "Hotel Ganga Imperial, Sarnath, Varanasi",
    description: HOTEL_TAGLINE + ". Rooms, a rooftop pool, dining and banquet halls in Sarnath.",
    ...(process.env.NEXT_PUBLIC_SITE_URL ? { images: ["/images/og-image.jpg"] } : {}),
  },
  title: "Hotel Ganga Imperial, Sarnath, Varanasi | Rooms, rooftop pool & banquet halls",
  description: DESCRIPTION,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-scroll-behavior: globals.css scrolls smoothly; this lets Next.js switch that off during route changes.
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: BEFORE_PAINT_SCRIPT,
          }}
        />
      </head>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
