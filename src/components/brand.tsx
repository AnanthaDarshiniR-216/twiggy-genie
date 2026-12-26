import { Sparkles } from "lucide-react";

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span
      className="bg-brand flex shrink-0 items-center justify-center rounded-xl text-primary-foreground"
      style={{ width: size, height: size }}
    >
      <Sparkles size={size / 2} />
    </span>
  );
}

export function BrandName() {
  return (
    <span className="flex items-center gap-3">
      <BrandMark />
      <span className="font-display text-xl font-bold text-foreground">Twiggy Genie</span>
    </span>
  );
}
