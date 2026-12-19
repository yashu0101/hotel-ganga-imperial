import Link from "next/link";
import InteriorShell from "@/components/layout/InteriorShell";
import PageIntro from "@/components/layout/PageIntro";
import TrackRequest from "@/components/booking/TrackRequest";
import { Container } from "@/components/ui/section";
import { canonical } from "@/lib/seo";

export const metadata = {
  ...canonical("/track"),
  title: "Track your request | Hotel Ganga Imperial",
  description: "Check the status of a request sent to Hotel Ganga Imperial, Sarnath, Varanasi.",
};

export default function TrackPage() {
  return (
    <InteriorShell>
      <PageIntro title="Track your request">
        <p>
          Enter the reference shown after you sent your request, and the email you gave. If you didn&apos;t give an
          email, please <Link href="/contact">contact us</Link>.
        </p>
      </PageIntro>
      <Container className="pt-12 pb-section">
        <TrackRequest />
      </Container>
    </InteriorShell>
  );
}
