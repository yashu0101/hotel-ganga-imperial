"use client";
import Link from "next/link";

/**
 * A link to the other dining page that opens it at the top, on its opening, as a new page would. The dining pages
 * share a layout that stays in place (dining/layout.tsx), so without this a link low on one page would leave the guest
 * part-way down the other.
 */
export default function ToTopLink(props: React.ComponentProps<typeof Link>) {
  return <Link {...props} scroll={false} onNavigate={() => window.scrollTo({ top: 0 })} />;
}
