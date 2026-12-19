"use client";
import { useState } from "react";
import Image from "next/image";
import type { Photo } from "@/lib/config";
import { Badge } from "@/components/ui/badge";
import PhotoViewer from "@/components/ui/photo-viewer";
import { Container, Section, SectionHeader } from "@/components/ui/section";

/**
 * Photos with a viewer (`PhotoViewer`: arrow keys, swipes or thumbnails move, Esc closes). The home page shows it only once it holds
 * enough of the hotel's real photos (GALLERY_MINIMUM); every sample photo carries its disclosure.
 *
 * Motion: the photos are unveiled from the foot up in reading order, each warming as it settles (motion.css, block 8).
 * Hover or keyboard focus zooms a photo slowly in its frame and settles a gold line inside it. The viewer rises out
 * of a fading backdrop and fades back on close; each new photo drifts in from the side it came from. With reduced
 * motion all of it is still, and the viewer opens and closes at once.
 */
export default function Gallery({ photos }: { photos: Photo[] }) {
  const [current, setCurrent] = useState<number | null>(null);
  return (
    <Section id="gallery" aria-labelledby="gallery-heading">
      <Container>
        <SectionHeader>
          <h2 id="gallery-heading">Around the hotel</h2>
        </SectionHeader>
        <div data-reveal-group="unveil" className="gallery-grid grid grid-cols-2 gap-3 md:grid-cols-4">
          {photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
              className="group relative aspect-4/3 cursor-zoom-in overflow-hidden border-0 bg-band p-0 first:col-span-2 first:row-span-2"
              onClick={e => {
                // Safari doesn't focus a clicked button: the viewer gives focus back to whatever had it.
                e.currentTarget.focus();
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
                // The button is the group and the focused element, so its own focus zooms the photo too.
                className="m-zoom size-full object-cover motion-safe:group-focus-visible:scale-105"
              />
              {/* Hover and focus: a dusk veil rises from the foot and a champagne line settles inside the frame. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-linear-to-t from-charcoal/45 via-charcoal/5 via-45% to-transparent opacity-0 transition-opacity duration-700 ease-(--m-ease) group-hover:opacity-100 group-focus-visible:opacity-100 after:absolute after:inset-2.5 after:border after:border-champagne/90 after:transition-[scale] after:duration-900 after:ease-(--m-ease) motion-safe:after:scale-[1.03] motion-safe:group-hover:after:scale-100 motion-safe:group-focus-visible:after:scale-100"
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
      <PhotoViewer photos={photos} openAt={current} onClose={() => setCurrent(null)} label="Hotel photo viewer" />
    </Section>
  );
}
