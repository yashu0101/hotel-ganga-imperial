"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Photo } from "@/lib/config";
import Icon from "@/components/Icon";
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
    <section className="section gallery" id="gallery" aria-labelledby="gallery-heading">
      <div className="wrap">
        <div className="section-head">
          <h2 id="gallery-heading">Around the hotel</h2>
        </div>
        <div className="g-grid">
          {photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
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
                // The first photo is shown at double size (globals.css), so it needs a larger source.
                sizes={i === 0 ? "(max-width:900px) 100vw, 50vw" : "(max-width:900px) 50vw, 25vw"}
              />
              {/* Real photos (the exterior, the front desk team) carry no label; representative ones say so. */}
              {p.sample && <span className="chip">Representative photo</span>}
            </button>
          ))}
        </div>
      </div>
      {current !== null && (
        <dialog
          className="photo-dialog night"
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
          <button className="photo-close" type="button" onClick={close} aria-label="Close photo viewer">
            <Icon name="close" />
          </button>
          <Image src={photos[current].src} alt={photos[current].caption} width={1200} height={850} sizes="90vw" />
          <div className="photo-controls">
            <button type="button" onClick={() => move(-1)} aria-label="Previous photo">
              <Icon name="chevron-left" />
            </button>
            <p aria-live="polite">
              {photos[current].caption}
              {photos[current].sample && " (representative photo)"}. Photo {current + 1} of {photos.length}
            </p>
            <button type="button" onClick={() => move(1)} aria-label="Next photo">
              <Icon name="chevron-right" />
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
