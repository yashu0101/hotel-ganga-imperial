import BookingRequest from "./BookingRequest";
import { getSettings } from "@/lib/db";

type SearchParams = Record<string, string | string[] | undefined>;

// The query string as the browser would send it, so the first paint (and the static-less HTML) already shows
// the celebration or dining form a link asks for.
export default async function BookPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, v);
  }
  const query = params.toString();
  // The form must work even when the settings can't be read: the reply window is then simply not mentioned.
  const responseTime = await getSettings().then(
    s => s.responseTime,
    () => "",
  );
  return <BookingRequest initialSearch={query ? "?" + query : ""} responseTime={responseTime} />;
}
