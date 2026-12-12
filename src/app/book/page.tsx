import BookingRequest from "./BookingRequest";

type SearchParams = Record<string, string | string[] | undefined>;

// The query string as the browser would send it, so the first paint (and the static-less HTML) already shows
// the celebration or dining form a link asks for.
export default async function BookPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, v);
  }
  const query = params.toString();
  return <BookingRequest initialSearch={query ? "?" + query : ""} />;
}
