import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Product photos (cut-outs on white) laid out as white tiles, filling whatever box it's given.
 * Used where a page needs a picture panel: the photos are static files in /public, so they show
 * to signed-out visitors too.
 */
export function PhotoMosaic({
  photos,
  columns = 2,
  className,
  priority = false,
}: {
  photos: readonly { src: string; alt: string }[];
  columns?: 2 | 3;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={cn("grid gap-3", columns === 3 ? "grid-cols-3" : "grid-cols-2", className)}
      style={{ gridTemplateRows: `repeat(${Math.ceil(photos.length / columns)}, minmax(0, 1fr))` }}
    >
      {photos.map((photo, i) => (
        <div key={photo.src} className="relative min-h-0 overflow-hidden rounded-xl bg-white">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            priority={priority && i < 2}
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="object-contain p-4"
          />
        </div>
      ))}
    </div>
  );
}
