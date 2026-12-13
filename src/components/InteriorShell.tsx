import Header, { ROOM_REQUEST } from "@/components/Header";
import MotionEffects from "@/components/MotionEffects";
import MobileReserve from "@/components/MobileReserve";
import Footer from "@/components/Footer";
import type { ReserveAction } from "@/lib/types";

/**
 * Every guest page but home and /book: the site's one navbar, the page, the footer and the phone reservation bar.
 * `reserve` is what the navbar's reservation button and the phone bar open.
 */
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
      <Header reserve={reserve} />
      <main id="page-content">{children}</main>
      <Footer />
      <MobileReserve href={reserve.href} label={reserve.label} />
    </div>
  );
}
