/**
 * "Ganga Imperial" in gold leaf, in the navbar (HeaderBar's Wordmark) and the footer: the user's call of 21 December
 * 2026. A gold gradient clipped to the letters, deep at the ends and bright in the middle (the `gold-*` colours in
 * globals.css). On a light surface it runs from gold-deep so the letters keep their edge on ivory; on night (the home
 * photo, the phone menu, the footer) and in the dark theme it runs bright. The gradient's stops are colour properties,
 * so a name that changes surface (the navbar leaving the home photo) can fade instead of snapping: add the transition's
 * timing where it is used. In forced colours it is plain text.
 *
 * `m-gilt` (motion.css, block 9): the name catches the light on hover and keyboard focus, a glint crossing the letters
 * and a warm glow (`filter`, which the transition here fades back out). It needs the name to sit in a link marked
 * `group`. Put it on an inline element around the words, not on a block that is wider than they are (the glint is sized
 * and timed to the box: in a wide box it rushes over the letters and spends the rest of its run on empty space).
 */
export const GOLD_NAME =
  "m-gilt bg-linear-to-r from-gold-deep via-gold to-gold-deep bg-clip-text text-transparent transition-[--tw-gradient-from,--tw-gradient-via,--tw-gradient-to,filter] dark:from-gold-bright dark:via-gold-light dark:to-gold-bright forced-colors:bg-none forced-colors:text-[CanvasText]";
