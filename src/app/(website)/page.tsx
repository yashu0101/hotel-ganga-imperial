import Header from "@/components/layout/Header";
import Hero from "@/components/home/Hero";
import Offers from "@/components/home/Offers";
import PartnerStrip from "@/components/home/PartnerStrip";
import Location from "@/components/home/Location";
import Rooms from "@/components/rooms/Rooms";
import Facilities from "@/components/home/Facilities";
import Events from "@/components/home/Events";
import Dining from "@/components/home/Dining";
import RequestSteps from "@/components/home/RequestSteps";
import Team from "@/components/home/Team";
import Founder from "@/components/home/Founder";
import FaqTeaser from "@/components/home/FaqTeaser";
import Gallery from "@/components/home/Gallery";
import Footer from "@/components/layout/Footer";
import MotionEffects from "@/components/layout/MotionEffects";
import MobileBar from "@/components/layout/MobileBar";
import PageTransition from "@/components/layout/PageTransition";
import SiteIntro from "@/components/home/SiteIntro";
import { ROOM_REQUEST } from "@/lib/navigation";
import { getHalls, getOffers, getRooms, getSettings, getTeamMembers } from "@/lib/db";
import { GALLERY_IMAGES, GALLERY_MINIMUM, SITE_CONFIG } from "@/lib/config";
import { canonical, hotelJsonLd, jsonLdScript } from "@/lib/seo";

// Static, refreshed every 5 minutes and immediately after admin edits (revalidatePath).
export const revalidate = 300;
export const metadata = { ...canonical("/") };

export default async function Home() {
  const [allRooms, offers, settings, allTeam, allHalls] = await Promise.all([
    getRooms(),
    getOffers(),
    getSettings(),
    getTeamMembers(),
    getHalls(),
  ]);
  const rooms = allRooms.filter(r => !r.hidden);
  const team = allTeam.filter(m => m.active);
  const halls = allHalls.filter(h => h.active);
  const realPhotos = GALLERY_IMAGES.filter(p => !p.sample);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            hotelJsonLd({
              rooms,
              contact: SITE_CONFIG.contact,
              siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "",
              times: {
                checkIn: settings.checkIn,
                checkOut: settings.checkOut,
                restaurant: settings.restaurantHours,
              },
            }),
          ),
        }}
      />
      <MotionEffects />
      <SiteIntro />
      <a
        className="fixed top-2 left-2 z-(--z-dialog) -translate-y-[200%] rounded-sm border-2 border-brand bg-card px-4 py-3 font-semibold text-foreground focus:translate-y-0"
        href="#main"
      >
        Skip to content
      </a>
      <Header overlay />
      <PageTransition>
        <main id="main">
          {/* What's on offer now, the rooms and prices, then everything else; where the hotel is comes last. */}
          <Hero rooms={rooms} hallCount={halls.length} />
          <PartnerStrip />
          <Offers offers={offers} />
          <Rooms rooms={rooms} />
          <Facilities halls={halls} />
          <Events halls={halls} />
          <Dining hours={{ restaurant: settings.restaurantHours, bar: settings.barHours }} />
          <RequestSteps responseTime={settings.responseTime} />
          <Founder />
          <Team members={team} band />
          {realPhotos.length >= GALLERY_MINIMUM && <Gallery photos={realPhotos} />}
          <FaqTeaser />
          <Location />
        </main>
        <Footer />
      </PageTransition>
      <MobileBar reserve={ROOM_REQUEST} />
    </>
  );
}
