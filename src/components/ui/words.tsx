import { Fragment, type CSSProperties } from "react";

/** Words after this many rise together, as MotionEffects does for scroll reveals. */
const MAX_STEPS = 12;

/**
 * A heading's text with each word in its own mask (motion.css block 12, .m-word), for a heading that rises word by
 * word as the page opens: put `m-enter-words` and its `--enter-i` on the heading. The words keep their spaces, so the
 * heading reads and copies as the same text.
 */
export function Words({ text }: { text: string }) {
  return text
    .trim()
    .split(/\s+/)
    .map((word, i) => (
      <Fragment key={i}>
        {i > 0 && " "}
        <span className="m-word">
          <span style={{ "--w": Math.min(i, MAX_STEPS) } as CSSProperties}>{word}</span>
        </span>
      </Fragment>
    ));
}
