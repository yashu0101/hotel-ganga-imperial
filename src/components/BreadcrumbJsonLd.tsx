import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";

/** The page's place in the site for search engines: the pages above it, then the page itself. Nothing without a site URL. */
export default function BreadcrumbJsonLd({ items }: { items: { name: string; path: string }[] }) {
  const data = breadcrumbJsonLd(items, process.env.NEXT_PUBLIC_SITE_URL || "");
  if (!data) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />;
}
