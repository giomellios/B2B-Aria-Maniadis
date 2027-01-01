import Image from "next/image";
import { Suspense } from "react";
import { Link } from "@/lib/i18n/navigation";
import { getT } from "@/lib/i18n/server";
import { getActiveCustomer } from "@/features/auth/server";
import { STRIP_PHOTOS } from "@/features/home/data/photos";

/**
 * A row of product photos that drifts slowly sideways (CSS only, see "Product strip" in
 * globals.css). The list is drawn twice so the loop has no seam; the copy is hidden from screen
 * readers and keyboard. It stops while hovered. On touch screens and with reduced motion it
 * does not move and is a row to swipe instead. Signed-in customers can open each range.
 */
function Strip({ signedIn }: { signedIn: boolean }) {
  const tiles = (copy: boolean) =>
    STRIP_PHOTOS.map((photo) => {
      const image = (
        <Image
          src={`/home/strip-${photo.id}.webp`}
          alt=""
          fill
          sizes="15rem"
          className="object-contain p-4"
        />
      );
      return (
        <li key={`${copy ? "b" : "a"}-${photo.id}`} className="strip-tile" aria-hidden={copy}>
          {signedIn ? (
            <Link
              href={`/collection/${photo.slug}`}
              tabIndex={copy ? -1 : undefined}
              className="relative block size-full"
            >
              {image}
            </Link>
          ) : (
            image
          )}
        </li>
      );
    });

  return (
    <div className="product-strip">
      <ul className="product-strip-track">
        {tiles(false)}
        {tiles(true)}
      </ul>
    </div>
  );
}

async function LiveStrip() {
  const customer = await getActiveCustomer();
  return <Strip signedIn={Boolean(customer)} />;
}

export async function ProductStrip() {
  const t = await getT();
  return (
    <section aria-label={t.home.hero.photosLabel} className="mt-16 md:mt-24">
      <Suspense fallback={<Strip signedIn={false} />}>
        <LiveStrip />
      </Suspense>
    </section>
  );
}
