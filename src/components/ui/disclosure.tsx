import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

// shadcn Accordion's look on native <details>: works without JavaScript, with find-in-page, and keeps every
// answer in the server-rendered HTML. Used for the FAQs on the home page and /guest-information.

/** A list of disclosures, ruled above and between items. */
function DisclosureList({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="disclosure-list" className={cn("border-t", className)} {...props} />;
}

/**
 * One question and its answer. The answer opens and closes smoothly (`m-details`, motion.css section 5). On hover or
 * keyboard focus the question takes the brand colour, a brass hairline draws under it and the chevron nudges the way
 * the row will move (down to open, up to close).
 */
function Disclosure({
  summary,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"details">, "summary"> & { summary: React.ReactNode }) {
  return (
    <details data-slot="disclosure" className={cn("group m-details border-b", className)} {...props}>
      <summary className="group/summary m-rule relative box-border flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold transition-colors duration-(--m-hover) ease-(--m-ease) hover:text-brand focus-visible:text-brand [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-brand transition-[rotate,translate] duration-(--m-hover) ease-(--m-ease) group-open:rotate-180 motion-safe:group-hover/summary:translate-y-0.5 motion-safe:group-focus-visible/summary:translate-y-0.5 motion-safe:group-open:group-hover/summary:-translate-y-0.5 motion-safe:group-open:group-focus-visible/summary:-translate-y-0.5 motion-reduce:transition-none"
        />
      </summary>
      <div className="pb-4 text-muted-foreground [&>p]:mb-0 [&>p+p]:mt-3">{children}</div>
    </details>
  );
}

export { DisclosureList, Disclosure };
