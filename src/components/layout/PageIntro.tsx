import Link from "next/link";
import { cn } from "@/lib/utils";
import { Container } from "@/components/ui/section";
import { Words } from "@/components/ui/words";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export type Crumb = { name: string; href: string };

const FRAME = {
  // The first section after an intro starts 48px below its rule, not a full section's padding. A night panel there
  // (the founder on /contact) keeps its even padding, and its colour change is the edge, so the intro drops its rule.
  default:
    "border-b pt-12 pb-8 max-md:pt-8 max-md:pb-6 [&+section:not(.night)]:pt-12 [&:has(+section.night)]:border-b-0",
  // A page that is only a message (404): more air, no rule.
  message: "min-h-[52vh] py-16 max-md:py-12",
};

/** The size of every interior page's h1 (page intros and the room and hall pages). */
export const pageTitleClass = "text-5xl tracking-[-0.015em]";

/**
 * The band at the top of an interior page: its padding and bottom rule. PageIntro uses it, and so do the room and
 * hall pages, whose tops are laid out differently, so every interior page starts the same way.
 */
export function IntroFrame({
  variant = "default",
  className,
  children,
}: {
  variant?: keyof typeof FRAME;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(FRAME[variant], className)}>
      <Container>{children}</Container>
    </div>
  );
}

/** Where the page sits: Home, the pages above it (nearest last), then the page itself as text. */
export function PageCrumbs({ title, crumbs, className }: { title: string; crumbs: Crumb[]; className?: string }) {
  return (
    <Breadcrumb className={cn("mb-4", className)}>
      <BreadcrumbList>
        {[{ name: "Home", href: "/" }, ...crumbs].map(c => (
          <BreadcrumbItem key={c.href}>
            <BreadcrumbLink asChild>
              <Link href={c.href}>{c.name}</Link>
            </BreadcrumbLink>
            <BreadcrumbSeparator />
          </BreadcrumbItem>
        ))}
        <BreadcrumbItem>
          <BreadcrumbPage>{title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/**
 * The top of every interior page: where it sits (breadcrumb, when it is below a section), its one h1, and a lede.
 * The current page is the last crumb, shown as text. `variant="message"` is the layout of a page that is only a
 * message (the 404 page).
 *
 * It is on screen when the page opens, so it plays a short entrance instead of a scroll reveal (motion.css section
 * 3): the breadcrumb fades in, the h1 rises word by word (block 12), then the lede, while the aside photo is unveiled
 * from its foot up; all settled in about a second. Pages leave the aside's own entrance to this component.
 */
export default function PageIntro({
  title,
  heading = title,
  crumbs = [],
  children,
  aside,
  className,
  variant = "default",
}: {
  title: string;
  /** The h1's content, when it needs markup inside the title (the breadcrumb keeps `title`). */
  heading?: React.ReactNode;
  /** Pages above this one, nearest last; the home page is added first. */
  crumbs?: Crumb[];
  children?: React.ReactNode;
  /** Shown beside the heading and lede from 901px up (a photo), below them on tablets and phones. */
  aside?: React.ReactNode;
  className?: string;
  variant?: "default" | "message";
}) {
  // The h1 is the first text when there is no breadcrumb, so it starts at once (it is often the largest paint).
  const crumbed = crumbs.length > 0;
  return (
    <IntroFrame variant={variant} className={className}>
      <div className={aside ? "grid gap-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center md:gap-12" : undefined}>
        <div>
          {crumbed && <PageCrumbs title={title} crumbs={crumbs} className="m-enter-fade" />}
          {/* A plain-text title rises word by word; one with markup inside rises as a whole. */}
          <h1
            className={cn(
              typeof heading === "string" ? "m-enter-words" : "m-enter",
              "max-w-[20ch]",
              crumbed ? "[--enter-i:1]" : "[--enter-i:0]",
              pageTitleClass,
            )}
          >
            {typeof heading === "string" ? <Words text={heading} /> : heading}
          </h1>
          {children && (
            // Lede: its blocks (a paragraph, then hours or actions) sit 24px apart. The spacing is a zero-specificity
            // margin, so a child's own margin class wins and margins still collapse.
            <div
              className={cn(
                "m-enter mt-4 max-w-measure space-y-6 text-lg leading-normal text-muted-foreground max-sm:text-base [&>:last-child]:mb-0",
                crumbed ? "[--enter-i:2]" : "[--enter-i:1]",
              )}
            >
              {children}
            </div>
          )}
        </div>
        {/* A plain box round the aside, so its entrance needs nothing from the page (it takes the aside's size in
            the grid). The photo's unveil is shortened in motion.css block 9 (.m-intro-photo). */}
        {aside && (
          <div className={cn("m-enter-unveil m-intro-photo", crumbed ? "[--enter-i:2]" : "[--enter-i:1]")}>{aside}</div>
        )}
      </div>
    </IntroFrame>
  );
}
