import {
  Building2,
  BriefcaseBusiness,
  ChefHat,
  ConciergeBell,
  Coffee,
  Diamond,
  DoorOpen,
  Flower2,
  Gem,
  Lightbulb,
  PartyPopper,
  Soup,
  Sparkles,
  Speaker,
  Theater,
  Users,
  UsersRound,
  UtensilsCrossed,
  Wine,
  type LucideIcon,
} from "lucide-react";
import type { VenueIcon } from "@/lib/venues";
import { cn } from "@/lib/utils";

const GLYPHS: Record<VenueIcon, LucideIcon> = {
  wedding: Gem,
  reception: Sparkles,
  corporate: BriefcaseBusiness,
  family: UsersRound,
  party: PartyPopper,
  catering: ChefHat,
  decoration: Flower2,
  sound: Speaker,
  stage: Theater,
  lighting: Lightbulb,
  hall: DoorOpen,
  guests: Users,
  floor: Building2,
  breakfast: Coffee,
  lunch: Soup,
  dinner: UtensilsCrossed,
  "room-service": ConciergeBell,
  bar: Wine,
  // Anything the keywords don't recognise: a neutral mark, never a wrong picture.
  other: Diamond,
};

/**
 * The icon for a hall's use or feature, a package's inclusion or a menu course (`venueIcon()` names it), drawn in
 * strokes of the current colour, as the rooms pages draw their inclusions (AmenityIconGlyph). Decorative.
 */
export default function VenueIconGlyph({ name, className }: { name: VenueIcon; className?: string }) {
  const Glyph = GLYPHS[name];
  return <Glyph aria-hidden="true" strokeWidth={1.5} className={cn("size-4 shrink-0", className)} />;
}
