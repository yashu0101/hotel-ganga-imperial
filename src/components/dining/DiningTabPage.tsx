import { ViewTransition } from "react";

/**
 * The content under the dining tabs (each dining page's own), as one layer for React's <ViewTransition>: switching
 * tabs, it moves out towards its own tab's side as the other page's content comes in from that tab's side (the
 * restaurant is the left tab, the bar the right), while the tabs' champagne line slides across (DiningSwitcher).
 * motion.css block 12. A page change from anywhere else is PageTransition's curtain instead: only the outermost
 * <ViewTransition> of a page that arrives or leaves plays.
 */
export default function DiningTabPage({ side, children }: { side: "left" | "right"; children: React.ReactNode }) {
  return (
    <ViewTransition enter={`tab-from-${side}`} exit={`tab-to-${side}`} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
