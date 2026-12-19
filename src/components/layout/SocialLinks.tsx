import { SITE_CONFIG, SOCIAL_LINKS, type SocialNetwork } from "@/lib/config";
import { NewTabNote } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

// Line marks for each network, on the 24px grid and stroke of the site's other icons (Lucide no longer ships logos).
const MARKS: Record<SocialNetwork, React.ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  facebook: <path d="M17 3h-2.5A4.5 4.5 0 0 0 10 7.5V10H7v4h3v7h4v-7h3l.5-4H14V7.5a1 1 0 0 1 1-1h2z" />,
  youtube: (
    <>
      <path d="M2.5 17a24 24 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24 24 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.6 49.6 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </>
  ),
  pinterest: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="m9 20.5 2.4-9.5" />
      <path d="M10.2 14.2c.5.8 1.3 1.2 2.3 1.2 2.1 0 3.6-1.9 3.6-4.3 0-2.6-2.1-4.4-4.8-4.4-2.9 0-4.8 2-4.8 4.4 0 1 .3 1.8.9 2.4" />
    </>
  ),
};

/**
 * The hotel's social media pages as a row of round champagne icons, each opening in a new tab. Only the pages set in
 * the environment show (SOCIAL_LINKS in config.ts), and with none set the row is left out. On hover or keyboard focus
 * an icon fills with champagne and, with motion allowed, rises a little.
 */
export default function SocialLinks({ className }: { className?: string }) {
  const links = SOCIAL_LINKS.filter(link => link.url);
  if (!links.length) return null;
  return (
    <ul aria-label="Our social media pages" className={cn("m-0 flex list-none flex-wrap gap-2.5 p-0", className)}>
      {links.map(link => (
        <li key={link.network}>
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            title={link.label}
            className={cn(
              "grid place-items-center rounded-full border border-champagne-light/35 text-champagne-light no-underline",
              "transition-[translate,background-color,color,border-color] duration-300 ease-(--m-ease)",
              "hover:border-champagne-light hover:bg-champagne-light hover:text-forest-deep motion-safe:hover:-translate-y-[3px]",
              "focus-visible:border-champagne-light focus-visible:bg-champagne-light focus-visible:text-forest-deep",
              "size-11",
            )}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
              className="size-[1.125rem]"
            >
              {MARKS[link.network]}
            </svg>
            <span className="sr-only">
              {SITE_CONFIG.hotelName} on {link.label}
              <NewTabNote />
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
