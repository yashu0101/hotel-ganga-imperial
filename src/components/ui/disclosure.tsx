import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

// shadcn Accordion's look on native <details>: works without JavaScript, with find-in-page, and keeps every
// answer in the server-rendered HTML. Used for the FAQs on the home page and /guest-information.

/** A list of disclosures, ruled above and between items. */
function DisclosureList({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="disclosure-list" className={cn("border-t", className)} {...props} />;
}

/** One question and its answer. */
function Disclosure({
  summary,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"details">, "summary"> & { summary: React.ReactNode }) {
  return (
    <details data-slot="disclosure" className={cn("group border-b", className)} {...props}>
      <summary className="box-border flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-brand transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="pb-4 text-muted-foreground [&>p]:mb-0 [&>p+p]:mt-3">{children}</div>
    </details>
  );
}

export { DisclosureList, Disclosure };
