import GuestClarity from "@/components/GuestClarity";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Rooms from "@/components/Rooms";
import Offers from "@/components/Offers";
import Amenities from "@/components/Amenities";
import Events from "@/components/Events";
import Dining from "@/components/Dining";
import Gallery from "@/components/Gallery";
import Team from "@/components/Team";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import DoorIntro from "@/components/DoorIntro";
import Experience from "@/components/Experience";
import MotionEffects from "@/components/MotionEffects";
import MobileReserve from "@/components/MobileReserve";
import { getOffers, getRooms, getSettings, getTeamMembers } from "@/lib/db";
import { SITE_CONFIG } from "@/lib/config";
import { canonical, hotelJsonLd, jsonLdScript } from "@/lib/seo";

// Static, refreshed every 5 minutes and immediately after admin edits (revalidatePath).
export const revalidate = 300;
export const metadata = { ...canonical("/") };

export default async function Home() {
  const [allRooms, offers, settings, allTeam] = await Promise.all([
    getRooms(),
    getOffers(),
    getSettings(),
    getTeamMembers(),
  ]);
  const rooms = allRooms.filter(r => !r.hidden);
  const team = allTeam.filter(m => m.active);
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
              times: { checkIn: settings.checkIn, checkOut: settings.checkOut },
            }),
          ),
        }}
      />
      <DoorIntro />
      <MotionEffects />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        {/* What guests decide on (rooms, rates, amenities) comes first; the scroll-driven tour follows. */}
        <Hero rooms={rooms} />
        <About />
        <Rooms rooms={rooms} preview />
        <Offers offers={offers} />
        <Amenities />
        <Experience />
        <Events preview />
        <Dining preview hours={{ restaurant: settings.restaurantHours, bar: settings.barHours }} />
        <Gallery />
        <Team members={team} />
        <GuestClarity />
      </main>
      <Footer />
      <MobileReserve />
      <BackToTop />
    </>
  );
}
