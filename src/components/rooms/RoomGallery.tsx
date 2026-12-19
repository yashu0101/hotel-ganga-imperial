"use client";
import { useState, ViewTransition, type MouseEvent } from "react";
import Image from "next/image";
import { roomPhotoTransition } from "@/components/rooms/RoomRow";
import { roomImageLabel } from "@/components/rooms/RoomRate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import PhotoViewer from "@/components/ui/photo-viewer";
import { roomPhotos } from "@/lib/rooms";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * A room page's photos, under the breadcrumb. From 601px: one photo fills the width; two sit large and small side by
 * side; three or more show the first large beside two stacked, with "View all N photos" over the corner. Up to 600px
 * every photo is in a strip to swipe through, edge to edge, with a "1 / N" counter. Any photo opens the photo viewer
 * at that photo.
 *
 * The first frame keeps the `room-detail-photo` hook: its photo drifts against the scroll (.m-parallax, so the frame
 * clips with overflow-clip) and is the end of the view transition from the room's row on /rooms. Each frame is
 * unveiled from its foot as the page opens (.m-enter-unveil). A representative photo carries its label, and a
 * caption that the room may differ.
 */
export default function RoomGallery({ room, className }: { room: Room; className?: string }) {
  const photos = roomPhotos(room);
  const [openAt, setOpenAt] = useState<number | null>(null);
  const [onScreen, setOnScreen] = useState(0);
  const label = roomImageLabel(room);
  const count = photos.length;
  const open = (index: number) => (e: MouseEvent<HTMLButtonElement>) => {
    // Safari doesn't focus a clicked button: the viewer gives focus back to whatever had it.
    e.currentTarget.focus();
    setOpenAt(index);
  };
  return (
    <figure className={cn("room-gallery relative m-0", className)}>
      <div
        className={cn(
          // Phones: a strip that snaps photo by photo, edge to edge.
          "-mx-gutter flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none]",
          // From 601px: the grid, one height for every layout.
          "sm:mx-0 sm:grid sm:h-[clamp(20rem,38vw,35rem)] sm:snap-none sm:overflow-visible",
          count === 2 && "sm:grid-cols-[2fr_1fr]",
          count >= 3 && "sm:grid-cols-[2fr_1fr] sm:grid-rows-2",
        )}
        onScroll={e => {
          const strip = e.currentTarget;
          setOnScreen(Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)));
        }}
      >
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            onClick={open(i)}
            aria-label={`View photo ${i + 1} of ${count}: ${photo.caption}`}
            className={cn(
              "group relative m-enter-unveil aspect-4/3 w-full shrink-0 cursor-zoom-in snap-center overflow-clip border-0 bg-band p-0 sm:aspect-auto sm:h-full",
              i === 0 && "room-detail-photo",
              i === 0 && count >= 3 && "sm:row-span-2",
              // The grid shows three; the rest are in the viewer.
              i >= 3 && "sm:hidden",
            )}
            style={{ ["--enter-i" as string]: i }}
          >
            {i === 0 ? (
              <ViewTransition name={roomPhotoTransition(room.slug)} share="morph" default="none">
                <Image
                  src={photo.src}
                  alt={room.sample ? "Representative photo for the " + room.name : photo.caption}
                  width={1600}
                  height={1000}
                  sizes="(max-width:600px) 100vw, 66vw"
                  preload
                  loading="eager"
                  className="m-parallax size-full object-cover"
                />
              </ViewTransition>
            ) : (
              <Image
                src={photo.src}
                alt={photo.caption}
                width={800}
                height={600}
                sizes="(max-width:600px) 100vw, 34vw"
                className="m-zoom size-full object-cover"
              />
            )}
            {i === 0 && label && (
              <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                {label}
              </Badge>
            )}
          </button>
        ))}
      </div>
      {count > 1 && (
        <>
          <p
            aria-hidden="true"
            className="num pointer-events-none absolute top-3 right-0 m-0 rounded-xs bg-night-deep/70 px-2.5 py-1 font-label text-xs font-semibold text-white sm:hidden"
          >
            {Math.min(onScreen, count - 1) + 1} / {count}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={open(0)}
            className="absolute right-3 bottom-3 z-1 border-transparent bg-card/92 text-foreground shadow-sm backdrop-blur-sm hover:bg-card max-sm:hidden"
          >
            View all {count} photos
          </Button>
        </>
      )}
      {room.sample && (
        <figcaption className="mt-2 text-sm text-muted-foreground">
          Your room&apos;s layout and furnishings may differ.
        </figcaption>
      )}
      <PhotoViewer
        photos={photos}
        openAt={openAt}
        onClose={() => setOpenAt(null)}
        label={room.name + " photo viewer"}
      />
    </figure>
  );
}
