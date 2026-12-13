import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import TrackRequest from "@/components/TrackRequest";
import { Container } from "@/components/ui/section";
import { canonical } from "@/lib/seo";

export const metadata = {
  ...canonical("/track"),
  title: "Track your request | Hotel Ganga Imperial",
  description: "Check the status of a reservation request sent to Hotel Ganga Imperial, Sarnath, Varanasi.",
};

export default function TrackPage() {
  return (
    <InteriorShell>
      <PageIntro title="Track your request">
        <p>
          Enter the reference from your receipt and the email you gave. For a request sent without an email,{" "}
          <Link href="/contact">contact the hotel</Link>.
        </p>
      </PageIntro>
      <Container className="pt-12 pb-section">
        <TrackRequest />
      </Container>
    </InteriorShell>
  );
}
