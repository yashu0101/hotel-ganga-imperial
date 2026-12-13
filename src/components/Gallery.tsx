"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Photo } from "@/lib/config";
import Icon from "@/components/Icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { cn } from "@/lib/utils";

/** The viewer's round 44px controls: line-coloured outline, text-coloured icon. */
const ROUND = "size-11 rounded-full border-border text-foreground";

/**
 * Photos with a viewer (native <dialog>; arrow keys move, Esc closes). The home page shows it only once it holds
 * enough of the hotel's real photos (GALLERY_MINIMUM); every sample photo carries its disclosure.
 */
export default function Gallery({ photos }: { photos: Photo[] }) {
  const [current, setCurrent] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const isOpen = current !== null;
  useEffect(() => {
    if (!isOpen) return;
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
      trigger.current?.focus();
    };
  }, [isOpen]);
  function close() {
    setCurrent(null);
  }
  function move(delta: number) {
    setCurrent(value => (value === null ? null : (value + delta + photos.length) % photos.length));
  }
  return (
    <Section id="gallery" aria-labelledby="gallery-heading">
      <Container>
        <SectionHeader>
          <h2 id="gallery-heading">Around the hotel</h2>
        </SectionHeader>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
              className="relative aspect-4/3 cursor-zoom-in overflow-hidden border-0 bg-band p-0 first:col-span-2 first:row-span-2"
              onClick={e => {
                trigger.current = e.currentTarget;
                setCurrent(i);
              }}
              aria-label={"View " + p.caption}
            >
              <Image
                src={p.src}
                alt={p.caption}
                width={480}
                height={360}
                // The first photo is shown at double size (first:col-span-2), so it needs a larger source.
                sizes={i === 0 ? "(max-width:900px) 100vw, 50vw" : "(max-width:900px) 50vw, 25vw"}
                className="size-full object-cover"
              />
              {/* Real photos (the exterior, the front desk team) carry no label; representative ones say so. */}
              {p.sample && (
                <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                  Representative photo
                </Badge>
              )}
            </button>
          ))}
        </div>
      </Container>
      {current !== null && (
        <dialog
          // The backdrop keeps a literal colour (night-deep at 85%): older Safari doesn't pass custom properties
          // into ::backdrop.
          className="night max-h-[94vh] w-[min(1100px,94vw)] rounded-sm border border-border p-4 backdrop:bg-[rgb(11_17_32/0.85)]"
          ref={dialog}
          aria-label="Hotel photo viewer"
          onCancel={close}
          onClick={e => {
            if (e.target === e.currentTarget) close();
          }}
          onKeyDown={e => {
            if (e.key === "ArrowLeft") move(-1);
            if (e.key === "ArrowRight") move(1);
          }}
        >
          <Button
            variant="outline"
            size="icon"
            className={cn(ROUND, "ml-auto flex")}
            type="button"
            onClick={close}
            aria-label="Close photo viewer"
          >
            <Icon name="close" />
          </Button>
          <Image
            src={photos[current].src}
            alt={photos[current].caption}
            width={1200}
            height={850}
            sizes="90vw"
            className="h-auto max-h-[76vh] w-full object-contain"
          />
          <div className="mt-3 flex items-center justify-between gap-4">
            <Button
              variant="outline"
              size="icon"
              className={ROUND}
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous photo"
            >
              <Icon name="chevron-left" />
            </Button>
            <p aria-live="polite" className="m-0 text-center text-sm">
              {photos[current].caption}
              {photos[current].sample && " (representative photo)"}. Photo {current + 1} of {photos.length}
            </p>
            <Button
              variant="outline"
              size="icon"
              className={ROUND}
              type="button"
              onClick={() => move(1)}
              aria-label="Next photo"
            >
              <Icon name="chevron-right" />
            </Button>
          </div>
        </dialog>
      )}
    </Section>
  );
}
