import Link from "next/link";
import { SITE_CONFIG } from "@/lib/config";
import { telHref, whatsappHref } from "@/lib/contact";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import Icon, { NewTabNote } from "@/components/Icon";

/**
 * Call and WhatsApp the hotel as two outline buttons; the contact page when no number is configured.
 * By default they sit in a row (stacked at full width on phones). `className` is merged into the wrapper, so a caller
 * can lay them out as a grid instead (e.g. "grid grid-cols-2 gap-2 max-xs:grid-cols-1"): the buttons then fill their
 * cells (and the full width of a column: `flex-col`).
 */
export default function ContactActions({ message = "", className }: { message?: string; className?: string }) {
  const tel = telHref(SITE_CONFIG.contact.phone);
  const whatsapp = whatsappHref(SITE_CONFIG.contact.whatsapp, message);
  const wrapper = cn("flex flex-wrap gap-x-6 gap-y-3", className);
  if (!tel && !whatsapp)
    return (
      <div className={wrapper}>
        <Button asChild variant="link">
          <Link href="/contact">Hotel contact details</Link>
        </Button>
      </div>
    );
  return (
    <div className={wrapper}>
      {tel && (
        <Button asChild variant="outline" className="max-sm:w-full">
          <a href={tel}>
            <Icon name="phone" />
            Call the hotel
          </a>
        </Button>
      )}
      {whatsapp && (
        <Button asChild variant="outline" className="max-sm:w-full">
          <a href={whatsapp} target="_blank" rel="noreferrer">
            <Icon name="chat" />
            WhatsApp
            <NewTabNote />
          </a>
        </Button>
      )}
    </div>
  );
}
