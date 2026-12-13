import * as React from "react";
import { cn } from "@/lib/utils";

export type SummaryRow = {
  /** Also the row's key, so labels must be unique within a list. */
  label: string;
  value: React.ReactNode;
  /** Nothing chosen yet (e.g. "Choose your dates"): the value is shown muted, as a prompt. */
  placeholder?: boolean;
};

/**
 * A request's details as label/value rows: the /book summary slip, the receipt and the /track result use it, so the
 * same request reads the same everywhere (muted label, semibold value, baselines aligned, ruled rows).
 * `compact` is the slip beside the form: tighter rows that never stack, and a label column only as wide as the
 * longest label (shared by every row through subgrid), so values keep the room on a 360px phone. Otherwise the label
 * column is 7–10rem and the rows stack on phones.
 */
export default function SummaryList({
  rows,
  compact = false,
  className,
  ...props
}: Omit<React.ComponentProps<"dl">, "children"> & { rows: SummaryRow[]; compact?: boolean }) {
  return (
    <dl
      className={cn(
        "m-0 grid",
        compact ? "grid-cols-[minmax(4.5rem,auto)_minmax(0,1fr)] gap-x-3" : "border-t",
        className,
      )}
      {...props}
    >
      {rows.map(row => (
        <div
          key={row.label}
          className={cn(
            "grid items-baseline border-b",
            compact
              ? "col-span-full grid-cols-subgrid py-2"
              : "grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)] gap-x-4 py-3 max-sm:grid-cols-1 max-sm:gap-1",
          )}
        >
          <dt className="text-sm text-muted-foreground">{row.label}</dt>
          <dd className={cn("m-0 font-semibold wrap-anywhere", row.placeholder && "font-normal text-muted-foreground")}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
