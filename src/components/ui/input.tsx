import * as React from "react";

import { cn } from "@/lib/utils";

// shadcn/ui Input in the site's field style: 48px tall, surface background, square corners.
// Motion: the border deepens on hover, and on focus the border and the ring ease in (the ring's colour fades from
// transparent; its outline style still switches at once, so nothing shows at rest, even in forced colours).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "box-border h-12 w-full min-w-0 rounded-sm border border-input bg-card px-4 py-3 font-label text-base leading-[1.4] text-foreground outline-transparent transition-[border-color,outline-color] duration-300 ease-out placeholder:text-muted-foreground placeholder:opacity-100 disabled:cursor-not-allowed disabled:opacity-60 file:inline-flex file:border-0 file:bg-transparent file:text-sm file:font-semibold",
        "hover:not-focus-visible:not-aria-invalid:not-disabled:border-foreground/60",
        "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
        "aria-invalid:border-2 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
