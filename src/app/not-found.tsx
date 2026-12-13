import Link from "next/link";
import InteriorShell from "@/components/InteriorShell";
import PageIntro from "@/components/PageIntro";

export default function NotFound() {
  return (
    <InteriorShell>
      <PageIntro title="We couldn't find that page." className="message-page">
        <p>The address may have changed. The rooms, dining and weddings pages are a good place to start.</p>
        <div className="actions">
          <Link className="btn btn-line" href="/">
            Home
          </Link>
          <Link className="text-link" href="/rooms">
            See the rooms
          </Link>
        </div>
      </PageIntro>
    </InteriorShell>
  );
}
