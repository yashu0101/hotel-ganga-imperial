import HeaderBar from "@/components/layout/HeaderBar";
import { ROOM_REQUEST } from "@/lib/navigation";
import { getHeaderMenu } from "@/lib/navigation-data";
import type { ReserveAction } from "@/lib/types";

/**
 * The navbar on every guest page, loaded on the server: it reads the rooms and halls the dropdowns list, then renders
 * the client bar. `reserve` is what the request button opens; `null` leaves it out. Client pages (/book, the error
 * page) render `HeaderBar` directly.
 */
export default async function Header({ reserve = ROOM_REQUEST }: { reserve?: ReserveAction | null }) {
  return <HeaderBar reserve={reserve} menu={await getHeaderMenu()} />;
}
