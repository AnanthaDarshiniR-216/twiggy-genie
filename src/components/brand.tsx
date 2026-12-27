import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

export const CREATOR = "DarshiniRagu";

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
      <span className="leading-tight">
        <span className="font-display block text-xl font-bold text-foreground">Twiggy Genie</span>
        <span className="block text-xs text-muted-foreground">by {CREATOR}</span>
      </span>
    </span>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-6 py-8 text-center text-sm text-muted-foreground">
      <p className="font-medium text-foreground">Twiggy Genie · Created by {CREATOR}</p>
      <p className="mt-1">Demo ordering: no real restaurant receives an order.</p>
      <Link to="/about" className="mt-2 inline-block text-primary-soft underline">
        About
      </Link>
    </footer>
  );
}
