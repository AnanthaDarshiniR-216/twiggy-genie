import { useState } from "react";
import biryani from "@/assets/biryani.asset.json";
import dessert from "@/assets/dessert.asset.json";
import dosa from "@/assets/dosa.asset.json";
import hero from "@/assets/hero.asset.json";
import parotta from "@/assets/parotta.asset.json";
import { cn } from "@/lib/utils";

export const PHOTOS = {
  biryani: biryani.url,
  dessert: dessert.url,
  dosa: dosa.url,
  hero: hero.url,
  parotta: parotta.url,
};

/** An illustrative photo for a cuisine; not a picture of that restaurant. */
export function photoFor(cuisine: string): string {
  if (/biryani|hyderabadi|mughlai/i.test(cuisine)) return PHOTOS.biryani;
  if (/south|udupi|tiffin/i.test(cuisine)) return PHOTOS.dosa;
  if (/dessert|sweet|bakery|ice/i.test(cuisine)) return PHOTOS.dessert;
  if (/kerala|chettinad|north|punjabi/i.test(cuisine)) return PHOTOS.parotta;
  return PHOTOS.hero;
}

/** Photos are served by Lovable hosting, so elsewhere a warm gradient shows instead. */
export function FoodImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div role="img" aria-label={alt} className={cn("bg-brand", className)} />;
  return (
    <img
      src={src}
      alt={alt}
      // the error can fire before React is listening, so check on mount too
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) setFailed(true);
      }}
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
