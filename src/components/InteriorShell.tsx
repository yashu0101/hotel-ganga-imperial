import Header from "@/components/Header";
import { ROOM_REQUEST } from "@/lib/navigation";
import MotionEffects from "@/components/MotionEffects";
import MobileBar from "@/components/MobileBar";
import Footer from "@/components/Footer";
import type { ReserveAction } from "@/lib/types";

/**
 * Every guest page but /book: the navbar, the page, the footer and the phone bar. `reserve` is what the navbar's
 * button and the phone bar open (a room request unless the page is about something else).
 */
export default function InteriorShell({
  children,
  reserve = ROOM_REQUEST,
  whatsappText,
}: {
  children: React.ReactNode;
  reserve?: ReserveAction;
  whatsappText?: string;
}) {
  return (
    <>
      <MotionEffects />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header reserve={reserve} />
      <main id="main">{children}</main>
      <Footer />
      <MobileBar reserve={reserve} whatsappText={whatsappText} />
    </>
  );
}
