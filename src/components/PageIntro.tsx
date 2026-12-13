import Link from "next/link";

export type Crumb = { name: string; href: string };

/**
 * The top of every interior page: where it sits (breadcrumb, when it is below a section), its one h1, and a lede.
 * The current page is the last crumb, shown as text.
 */
export default function PageIntro({
  title,
  crumbs = [],
  children,
  aside,
  className = "",
}: {
  title: string;
  /** Pages above this one, nearest last; the home page is added first. */
  crumbs?: Crumb[];
  children?: React.ReactNode;
  /** Shown beside the heading and lede from 900px up (a photo), below them on phones. */
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={"page-intro" + (className ? " " + className : "")}>
      <div className={"wrap" + (aside ? " page-intro-grid" : "")}>
        <div className="page-intro-main">
          {crumbs.length > 0 && (
            <nav className="crumbs" aria-label="Breadcrumb">
              <ol>
                <li>
                  <Link href="/">Home</Link>
                </li>
                {crumbs.map(c => (
                  <li key={c.href}>
                    <Link href={c.href}>{c.name}</Link>
                  </li>
                ))}
                <li aria-current="page">{title}</li>
              </ol>
            </nav>
          )}
          <h1>{title}</h1>
          {children && <div className="page-lede">{children}</div>}
        </div>
        {aside}
      </div>
    </div>
  );
}
