import { Container, Eyebrow } from "@/components/ui/section";

/**
 * A page's closing band, in place of the footer's own invitation (the page passes `footerInvite={false}`): a night
 * panel framed by a champagne hairline, with an eyebrow, a heading, an optional lede, the page's ways to send a request
 * (`children`: buttons), anything to add under them, and a closing note. The room pages (RoomInvite), /dining and the
 * banquet pages end with it. In the dark theme the page is near the night colour, so the band gets a top edge.
 * It fades in as it scrolls into view.
 */
export default function InviteBand({
  id,
  headingId,
  eyebrow,
  title,
  lede,
  children,
  more,
  note,
}: {
  /** The section's id, for links down to it ("#book"). */
  id?: string;
  headingId: string;
  eyebrow: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  /** The buttons, side by side (stacked at full width on phones). */
  children: React.ReactNode;
  /** Under the buttons: what to have ready, an email address. */
  more?: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      // m-open: the panel widens to the full page as it scrolls in (motion.css block 12).
      className="night m-open bg-night py-section theme-dark:border-t theme-dark:border-night-line"
    >
      <Container>
        <div
          data-reveal="fade"
          className="relative grid justify-items-center px-6 py-14 text-center before:pointer-events-none before:absolute before:inset-0 before:border before:border-champagne/45 md:px-16 md:py-20"
        >
          <Eyebrow className="text-champagne">{eyebrow}</Eyebrow>
          <h2 id={headingId} className="mt-5 max-w-[24ch] text-4xl text-balance">
            {title}
          </h2>
          {lede && <p className="m-0 mt-4 max-w-[56ch] text-muted-foreground">{lede}</p>}
          <div className="mt-9 flex flex-wrap justify-center gap-3 max-sm:w-full max-sm:flex-col">{children}</div>
          {more}
          {note && <p className="m-0 mt-6 max-w-[56ch] text-sm text-muted-foreground">{note}</p>}
        </div>
      </Container>
    </section>
  );
}
