/**
 * The card of a request panel beside a room, a hall or the menu (the room page's RoomRequestPanel, the hall pages'
 * HallEnquiryPanel, /dining's TableRequestPanel): the same border, padding and soft shadow.
 */
export const PANEL =
  "grid gap-5 rounded-sm border bg-card p-6 shadow-[0_24px_60px_-34px_rgb(var(--shadow-rgb)/0.45)] max-sm:p-5";

/** A note beside a champagne dot, under a panel's button. */
export function PanelNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 flex gap-2.5 text-sm text-muted-foreground">
      <span aria-hidden="true" className="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-champagne" />
      <span>{children}</span>
    </p>
  );
}
