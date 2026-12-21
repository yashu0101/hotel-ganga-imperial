import type { MetadataRoute } from "next";
import { getHalls, getRooms } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return [];
  const [rooms, halls] = await Promise.all([getRooms(), getHalls()]);
  return [
    "",
    "/rooms",
    "/dining",
    "/dining/bar",
    "/banquet",
    "/banquet/packages",
    "/guest-information",
    "/contact",
    "/track",
    "/privacy",
    ...rooms.filter(r => !r.hidden).map(r => "/rooms/" + r.slug),
    ...halls.filter(h => h.active).map(h => "/banquet/halls/" + h.slug),
  ].map(route => ({ url: new URL(route, site).href }));
}
