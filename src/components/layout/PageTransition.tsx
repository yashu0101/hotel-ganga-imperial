import { ViewTransition } from "react";

/**
 * A page's own content (its main and footer, in one plain box), which changes as one piece when the guest follows a
 * link (motion.css block 12: `page-out`, `page-in`): the next page wipes up over the last one from the foot of the
 * screen while the last one drifts up and dims, like a new page laid over the old. The navbar and the phone bar stay
 * outside it and keep their place on top. Each page renders its own, so it mounts and unmounts with the page; `none`
 * otherwise, so nothing animates when a page only updates. Shared photos inside it (a room's photo moving into its
 * page) still morph on their own.
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {/* The page colour: a snapshot holds only what the box paints, so without it the last page would show
          through the parts of the next one that have no background of their own. */}
      <div className="bg-background print:bg-transparent">{children}</div>
    </ViewTransition>
  );
}
