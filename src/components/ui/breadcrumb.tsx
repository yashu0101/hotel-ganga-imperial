import * as React from "react";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

// shadcn/ui Breadcrumb, written for the guest site. Server-safe (no hooks of its own, no "use client").
// One difference from shadcn's: BreadcrumbSeparator goes INSIDE the item it follows, and an item never breaks
// between its link and its separator. So when the trail wraps on a phone, a line can end with "/" but never
// start with one.
//
//   <Breadcrumb>
//     <BreadcrumbList>
//       <BreadcrumbItem>
//         <BreadcrumbLink asChild><Link href="/">Home</Link></BreadcrumbLink>
//         <BreadcrumbSeparator />
//       </BreadcrumbItem>
//       <BreadcrumbItem><BreadcrumbPage>This page</BreadcrumbPage></BreadcrumbItem>
//     </BreadcrumbList>
//   </Breadcrumb>

function Breadcrumb({ ...props }: React.ComponentProps<"nav">) {
  return <nav aria-label="Breadcrumb" data-slot="breadcrumb" {...props} />;
}

function BreadcrumbList({ className, ...props }: React.ComponentProps<"ol">) {
  return (
    <ol
      data-slot="breadcrumb-list"
      className={cn(
        "flex list-none flex-wrap items-center gap-y-1 text-sm break-words text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

function BreadcrumbItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="breadcrumb-item" className={cn("inline-flex items-center", className)} {...props} />;
}

function BreadcrumbLink({ asChild, className, ...props }: React.ComponentProps<"a"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "a";
  return (
    <Comp
      data-slot="breadcrumb-link"
      // 24px tall so each crumb is a comfortable target on a phone. On hover the underline thickens and warms to gold.
      className={cn(
        "inline-flex min-h-6 items-center text-brand underline decoration-1 underline-offset-[0.2em] transition-[text-decoration-color] duration-200 ease-out hover:decoration-champagne hover:decoration-2",
        className,
      )}
      {...props}
    />
  );
}

/** The current page: plain text, not a link. */
function BreadcrumbPage({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="breadcrumb-page"
      aria-current="page"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  );
}

/** The "/" after a crumb. Put it inside that crumb's BreadcrumbItem, after the link. */
function BreadcrumbSeparator({ children, className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden="true"
      className={cn("mx-2 text-line", className)}
      {...props}
    >
      {children ?? "/"}
    </span>
  );
}

export { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator };
