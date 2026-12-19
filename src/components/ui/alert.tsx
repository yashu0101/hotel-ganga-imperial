import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Every alert on the site appears in answer to something (a failed send, a lookup, a sign-in), so it settles in: a
// fade and a 4px drop as it mounts (tw-animate-css; nothing with reduced motion).
const alertVariants = cva(
  "fade-in slide-in-from-top-1 animation-duration-500 ease-out motion-safe:animate-in relative grid w-full grid-cols-[0_1fr] items-start gap-y-2 rounded-sm border border-l-4 bg-card p-4 text-sm text-foreground has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current",
  {
    variants: {
      variant: {
        default: "border-border border-l-brand",
        destructive: "border-destructive *:data-[slot=alert-title]:text-destructive [&>svg]:text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-title" className={cn("col-start-2 min-h-4 font-semibold", className)} {...props} />;
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("col-start-2 grid justify-items-start gap-1 text-sm text-foreground [&_p]:m-0", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
