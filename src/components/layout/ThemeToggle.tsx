"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/context";
import { cn } from "@/lib/utils";

function ThemeIcon({ dark, className }: { dark: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
    >
      {dark ? (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </>
      ) : (
        <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />
      )}
    </svg>
  );
}

/**
 * The theme switch: a round ghost icon button in the header; `withLabel` adds visible text (the phone menu).
 * `className` lets the header place it (it is hidden on phones, where the menu carries the labelled one).
 * The icon tilts on hover and focus, and turns in when the guest switches (`m-theme-turn`, motion.css block 9). It
 * is keyed on the number of switches, not on the theme, so it never turns when the page loads or the theme is
 * corrected after hydration.
 */
export default function ThemeToggle({ withLabel = false, className }: { withLabel?: boolean; className?: string }) {
  const { theme, setTheme } = useApp();
  const [turns, setTurns] = useState(0);
  const dark = theme === "dark";
  const label = dark ? "Use light theme" : "Use dark theme";
  return (
    <Button
      type="button"
      variant={withLabel ? "outline" : "ghost"}
      size={withLabel ? "default" : "icon"}
      className={cn("group/theme", withLabel ? "w-full" : "size-11 rounded-full text-foreground", className)}
      // The accessible name matches the visible label (WCAG 2.5.3); in the header only the icon shows.
      aria-label={label}
      title={label}
      onClick={() => {
        setTurns(n => n + 1);
        setTheme(dark ? "light" : "dark");
      }}
    >
      <ThemeIcon
        key={turns}
        dark={dark}
        className={cn(
          "transition-[rotate] duration-300 ease-(--m-ease) motion-safe:group-hover/theme:-rotate-12 motion-safe:group-focus-visible/theme:-rotate-12",
          turns > 0 && "m-theme-turn",
        )}
      />
      {withLabel && <span>{label}</span>}
    </Button>
  );
}
