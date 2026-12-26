import { CITIES, COMMON_ALLERGENS, type Diet } from "@/lib/twiggy/rules";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const DIETARY_OPTIONS: { value: Diet; label: string }[] = [
  { value: "veg", label: "🌿 Vegetarian" },
  { value: "nonveg", label: "🍖 Non-Vegetarian" },
  { value: "jain", label: "🌾 Jain" },
  { value: "eggetarian", label: "🥚 Eggetarian" },
];

export function DietPicker({ value, onChange }: { value: Diet; onChange: (d: Diet) => void }) {
  return (
    <div role="radiogroup" aria-label="Dietary preference" className="grid grid-cols-2 gap-2">
      {DIETARY_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-xl border px-3 py-2.5 text-sm font-medium transition-all",
            value === opt.value
              ? "border-primary/50 bg-primary/15 text-primary-soft"
              : "border-input text-muted-foreground hover:border-foreground/30",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function AllergenPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (a: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {COMMON_ALLERGENS.map((a) => {
        const on = value.includes(a);
        return (
          <button
            key={a}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== a) : [...value, a])}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-all",
              on
                ? "border-destructive/50 bg-destructive/15 text-destructive"
                : "border-input text-muted-foreground hover:border-foreground/30",
            )}
          >
            {a.replace("_", " ")}
          </button>
        );
      })}
    </div>
  );
}

export function CityPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label="City"
        className="h-auto w-full rounded-xl border-border bg-secondary px-4 py-3 text-sm"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CITIES.map((c) => (
          <SelectItem key={c} value={c}>
            {c}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
