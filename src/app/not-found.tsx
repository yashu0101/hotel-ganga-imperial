import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <InteriorShell>
      <PageIntro title="We couldn't find that page." variant="message">
        <p>The address may have changed. The rooms, dining and weddings pages are a good place to start.</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button asChild variant="outline">
            <Link href="/">Home</Link>
          </Button>
          <Button asChild variant="link">
            <Link href="/rooms">See the rooms</Link>
          </Button>
        </div>
      </PageIntro>
    </InteriorShell>
  );
}
