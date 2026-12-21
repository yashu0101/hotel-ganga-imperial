import Header from "@/components/layout/Header";
import { ROOM_REQUEST } from "@/lib/navigation";
import MotionEffects from "@/components/layout/MotionEffects";
import MobileBar from "@/components/layout/MobileBar";
import Footer from "@/components/layout/Footer";
import PageTransition from "@/components/layout/PageTransition";
import type { ReserveAction } from "@/lib/types";

/**
 * Every guest page but /book: the navbar, the page, the footer and the phone bar. `reserve` is what the navbar's
 * button and the phone bar open (a room request unless the page is about something else). Pages that end with their
 * own night request panel pass `footerInvite={false}`, so the footer doesn't add a second one; /rooms passes
 * `footerInvite="request"`, so the footer's button sends a request instead of exploring the rooms again. A page that opens edge
 * to edge under the navbar, on a photo (/rooms) or a night panel (NightOpening: /dining, the banquet pages), passes
 * `overlay`, as the home page does to `Header`. A layout over several pages whose phone bar differs between them (the
 * dining layout) passes its own `mobileBar` instead of `reserve`'s and `whatsappText`'s.
 */
export default function InteriorShell({
  children,
  reserve = ROOM_REQUEST,
  whatsappText,
  footerInvite = true,
  overlay = false,
  mobileBar,
}: {
  children: React.ReactNode;
  reserve?: ReserveAction;
  whatsappText?: string;
  footerInvite?: boolean | "request";
  overlay?: boolean;
  mobileBar?: React.ReactNode;
}) {
  return (
    <>
      <MotionEffects />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header reserve={reserve} overlay={overlay} />
      <PageTransition>
        <main id="main">{children}</main>
        <Footer invite={footerInvite} />
      </PageTransition>
      {mobileBar ?? <MobileBar reserve={reserve} whatsappText={whatsappText} />}
    </>
  );
}
