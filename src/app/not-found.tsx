import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";
import { Button } from "@/components/ui/button";

// Its own title, not the home page's; a missing page is never indexed.
export const metadata = {
  title: "Page not found | Hotel Ganga Imperial",
  description:
    "The page you were looking for isn't on the Hotel Ganga Imperial website. Start from the home page or the rooms.",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <InteriorShell>
      <PageIntro title="We couldn't find that page." variant="message">
        <p>The address may have changed. The rooms, dining and banquet pages are a good place to start.</p>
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
