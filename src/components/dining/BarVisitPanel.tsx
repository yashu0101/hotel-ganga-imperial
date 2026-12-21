import Link from "next/link";
import ContactActions from "@/components/layout/ContactActions";
import Icon from "@/components/ui/icon";
import { PANEL, PanelNote } from "@/components/ui/request-panel";
import { BAR_NAME, RESTAURANT_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

/**
 * The /dining/bar panel beside the drinks, where the restaurant's page has its table panel, in the same card: the
 * bar's hours (Admin → Settings; left out while blank), a call or WhatsApp about the bar (a bar takes no table
 * requests, so there is no form), and the way to the restaurant's menu (/dining#menu) for dinner first.
 */
export default function BarVisitPanel({ hours, className }: { hours: string; className?: string }) {
  return (
    <section id="visit" aria-labelledby="visit-title" className={cn(PANEL, className)}>
      <div className="grid gap-1">
        <p className="eyebrow m-0 text-muted-foreground">{BAR_NAME}</p>
        <h2 id="visit-title" className="m-0 font-heading text-3xl leading-tight font-normal">
          Visit the bar
        </h2>
      </div>
      {hours.trim() && (
        <dl className="m-0 grid gap-1 border-y py-4">
          <dt className="eyebrow text-muted-foreground">Opening hours</dt>
          <dd className="num m-0 font-heading text-2xl">{hours}</dd>
        </dl>
      )}
      <PanelNote>Call or WhatsApp us to ask what&apos;s being served today, or anything else about the bar.</PanelNote>
      <ContactActions
        message={`Hello, I'd like to ask about ${BAR_NAME} at Hotel Ganga Imperial.`}
        className="gap-x-3 [&>*]:flex-1"
      />
      <div className="grid gap-2 border-t pt-4">
        <p className="eyebrow m-0 text-muted-foreground">Dinner first?</p>
        <Link href="/dining#menu" className="group inline-flex items-center gap-2 text-sm text-foreground">
          See the menu at {RESTAURANT_NAME}
          <Icon name="arrow-right" className="m-nudge size-4" />
        </Link>
      </div>
    </section>
  );
}
