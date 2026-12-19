import * as React from "react";

import { cn } from "@/lib/utils";

// shadcn/ui Textarea in the site's field style and motion (see input.tsx).
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "box-border flex min-h-28 w-full resize-y rounded-sm border border-input bg-card px-4 py-3 font-label text-base leading-[1.4] text-foreground outline-transparent transition-[border-color,outline-color] duration-300 ease-out placeholder:text-muted-foreground placeholder:opacity-100 disabled:cursor-not-allowed disabled:opacity-60",
        "hover:not-focus-visible:not-aria-invalid:not-disabled:border-foreground/60",
        "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
        "aria-invalid:border-2 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
