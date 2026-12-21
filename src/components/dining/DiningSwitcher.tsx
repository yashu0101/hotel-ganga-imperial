import { ViewTransition } from "react";
import Link from "next/link";
import { BAR_MARK, RESTAURANT_MARK, VenueMark } from "@/components/dining/marks";
import { DiningTitle } from "@/components/home/Dining";
import Icon from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { BAR_NAME, BAR_PATH, RESTAURANT_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

/**
 * Right under the night opening of /dining and /dining/bar (21 December 2026): the hotel's two places to eat and
 * drink as two tabs, so each page shows both and leads to the other, and it is plain which one is open.
 *
 * The tabs sit on a rail (the linen band; in the dark theme the night green of the opening above). The open one is cut
 * from the page below: the page's own colour, framed by hairlines at its sides, a champagne bar along its top, its
 * mark in a filled champagne ring, and "You are here"; it reaches over the rail's bottom rule (`-mb-px`), so it runs on
 * into the page, as a tab runs into its folder. The other stays on the rail in muted ink, says where it leads
 * ("Visit the bar") with an arrow, and on hover or keyboard focus only brightens, its arrow moving on: the bar along
 * the top is the open tab's alone, so a hover never looks like a second open tab.
 *
 * Switching tabs, the champagne bar slides from the tab that was open to the one that opens (a shared
 * <ViewTransition>, motion.css block 12), while the pages' content below changes over (DiningTabPage).
 *
 * Each tab is a link with `aria-current="page"` on the open one: the mark, then the name, the hours and where it
 * stands ("You are here" or where it leads) one under the other, so both tabs keep one height. Both stay side by side
 * on phones, with the mark above the short names; from 601px the mark sits beside the full names.
 */
export default function DiningSwitcher({
  current,
  restaurantHours,
  barHours,
}: {
  current: "restaurant" | "bar";
  restaurantHours: string;
  barHours: string;
}) {
  const places = [
    {
      id: "restaurant",
      href: "/dining",
      // The full name, never broken at "Multi-Cuisine"'s hyphen; "Triveni" on phones.
      name: <DiningTitle />,
      short: RESTAURANT_NAME,
      mark: RESTAURANT_MARK,
      hours: restaurantHours,
      go: "See the restaurant",
    },
    {
      id: "bar",
      href: BAR_PATH,
      name: BAR_NAME,
      short: BAR_NAME,
      mark: BAR_MARK,
      hours: barHours,
      go: "Visit the bar",
    },
  ] as const;
  return (
    <nav
      aria-label="Dining at Hotel Ganga Imperial"
      className="border-b bg-band pt-4 theme-dark:bg-night-deep sm:pt-6 print:hidden"
    >
      <Container className="grid grid-cols-2">
        {places.map(place => {
          const here = place.id === current;
          return (
            <Link
              key={place.id}
              href={place.href}
              aria-current={here ? "page" : undefined}
              // The dining pages share a layout that stays in place: the view stays at the tabs while the page changes.
              scroll={false}
              className={cn(
                "group relative -mb-px grid content-center justify-items-start gap-x-5 gap-y-3 px-4 py-5 no-underline sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:px-8 sm:py-7",
                here
                  ? // The open tab: the page's colour, its sides framed, a champagne bar along its top (data-tab-line).
                    "border-x border-b border-b-background bg-background text-foreground"
                  : // The other only brightens on hover and focus; the bar stays the open tab's alone.
                    "border-x border-transparent text-muted-foreground transition-colors duration-300 hover:bg-background/40 hover:text-foreground focus-visible:bg-background/40 focus-visible:text-foreground",
              )}
            >
              {here && (
                <ViewTransition name="dining-tab-line" share="tab-line">
                  <span aria-hidden="true" data-tab-line className="absolute inset-x-0 top-0 h-1 bg-champagne" />
                </ViewTransition>
              )}
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-full border transition-colors duration-300 sm:row-span-2 sm:size-14",
                  here
                    ? "border-champagne bg-champagne text-forest-deep"
                    : "border-champagne/60 text-champagne-deep group-hover:border-champagne dark:text-champagne",
                )}
              >
                <VenueMark mark={place.mark} className="size-5 sm:size-7" />
              </span>
              <span className="grid min-w-0 gap-1">
                <span className="font-heading text-lg leading-tight text-balance sm:text-2xl">
                  <span className="sm:hidden">{place.short}</span>
                  <span className="max-sm:hidden">{place.name}</span>
                </span>
                {place.hours.trim() && (
                  <span className="num text-xs text-muted-foreground sm:text-sm">Open {place.hours}</span>
                )}
              </span>
              {here ? (
                // aria-current already tells screen readers which tab is open.
                <span
                  aria-hidden="true"
                  className="flex items-center gap-2 text-xs font-semibold text-champagne-deep sm:col-start-2 sm:text-sm dark:text-champagne"
                >
                  <span className="size-2 rounded-full bg-champagne" />
                  You are here
                </span>
              ) : (
                <span className="flex items-center gap-2 text-xs font-semibold text-foreground sm:col-start-2 sm:text-sm">
                  {place.go}
                  <Icon name="arrow-right" className="m-nudge size-4 text-champagne-deep dark:text-champagne" />
                </span>
              )}
            </Link>
          );
        })}
      </Container>
    </nav>
  );
}
