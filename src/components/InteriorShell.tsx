import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import MotionEffects from "@/components/MotionEffects";
import MobileReserve from "@/components/MobileReserve";
import Footer from "@/components/Footer";

const PAGES = [
  { href: "/rooms", label: "Rooms" },
  { href: "/dining", label: "Dining" },
  { href: "/celebrations", label: "Celebrations" },
  { href: "/guest-information", label: "Guest guide" },
  { href: "/contact", label: "Contact" },
];

/** What the page's reservation buttons open: the header's and, on phones, the floating bar's. */
export type ReserveAction = { href: string; label: string };
const ROOM_REQUEST: ReserveAction = { href: "/book", label: "Request a reservation" };

export default function InteriorShell({
  children,
  reserve = ROOM_REQUEST,
}: {
  children: React.ReactNode;
  reserve?: ReserveAction;
}) {
  return (
    <div className="interior-page">
      <MotionEffects />
      <a className="skip" href="#page-content">
        Skip to content
      </a>
      <header className="interior-header">
        <Link className="wordmark" href="/">
          <small>Hotel</small>Ganga Imperial
        </Link>
        <nav aria-label="Hotel pages">
          {PAGES.map(page => (
            <Link key={page.href} href={page.href}>
              {page.label}
            </Link>
          ))}
        </nav>
        <div className="interior-actions">
          <ThemeToggle />
          <Link className="btn btn-solid interior-cta" href={reserve.href} data-reserve-cta>
            {reserve.label}
          </Link>
        </div>
      </header>
      <main id="page-content">{children}</main>
      <Footer />
      <MobileReserve href={reserve.href} label={reserve.label} />
    </div>
  );
}
