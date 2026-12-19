import type { Metadata } from "next";
import "./app.css";
import { DM_Sans, Manrope, Playfair_Display } from "next/font/google";
import { AppProvider } from "@/lib/context";
import { HOTEL_TAGLINE } from "@/lib/config";

// The site's three typefaces (roles in globals.css: --display, --body, --label). Self-hosted by next/font, so there is
// no third-party request, and each gets a fallback font sized to its metrics, so text doesn't move when it loads.
// All three are variable fonts: one file per style covers every weight used.
// Playfair Display: headings, room names, statements (regular and medium; italic for a highlighted word).
const display = Playfair_Display({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});
// DM Sans: paragraphs, navigation, menus. Its optical-size axis keeps 13px navigation as clear as 17px text.
const body = DM_Sans({ subsets: ["latin", "latin-ext"], axes: ["opsz"], display: "swap", variable: "--font-dm-sans" });
// Manrope: eyebrows, labels, booking fields, buttons, prices and other small interface text.
const label = Manrope({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-manrope" });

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
  "Hotel Ganga Imperial in Ledhupur, Sarnath, Varanasi: rooms and a suite, the Triveni Multi-Cuisine Restaurant and banquet halls for weddings and events.";

export const metadata: Metadata = {
  ...(process.env.NEXT_PUBLIC_SITE_URL ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL) } : {}),
  robots: { index: process.env.SITE_READY_FOR_INDEXING === "true", follow: true },
  openGraph: {
    title: "Hotel Ganga Imperial, Sarnath, Varanasi",
    description: HOTEL_TAGLINE + ". Rooms, dining and banquet halls in Sarnath, Varanasi.",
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
    description: HOTEL_TAGLINE + ". Rooms, dining and banquet halls in Sarnath, Varanasi.",
    ...(process.env.NEXT_PUBLIC_SITE_URL ? { images: ["/images/og-image.jpg"] } : {}),
  },
  title: "Hotel Ganga Imperial | Rooms, dining and banquets in Sarnath",
  description: DESCRIPTION,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-scroll-behavior: globals.css scrolls smoothly; this lets Next.js switch that off during route changes.
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${body.variable} ${label.variable}`}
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
