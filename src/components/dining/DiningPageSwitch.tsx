"use client";
import { useSelectedLayoutSegment } from "next/navigation";

/**
 * Picks what the dining layout shows for the open page: `bar` on /dining/bar, `restaurant` on /dining. Both are
 * rendered on the server and passed in; as they are the same components in the same place, switching tabs updates
 * them in place instead of building them again, so the opening's entrance doesn't replay and the view doesn't move.
 */
export default function DiningPageSwitch({ restaurant, bar }: { restaurant: React.ReactNode; bar: React.ReactNode }) {
  return useSelectedLayoutSegment() === "bar" ? bar : restaurant;
}
