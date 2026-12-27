import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LocationPicker } from "@/components/location-picker";
import { McpAccess } from "@/components/mcp-access";
import { AllergenPicker, DietPicker } from "@/components/profile-fields";
import {
  clearMyPreferences,
  getMyPreferences,
  getMyProfile,
  updateMyProfile,
} from "@/lib/twiggy.functions";
import type { Diet } from "@/lib/twiggy/rules";

export const Route = createFileRoute("/_authenticated/app/profile")({
  head: () => ({ meta: [{ title: "Your Profile — Twiggy Genie" }] }),
  component: ProfilePage,
});

interface Form {
  name: string;
  dietary_preference: Diet;
  allergens: string[];
  default_budget: number;
  street: string;
  area: string;
  state: string;
  pincode: string;
}

function ProfilePage() {
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const saveProfile = useServerFn(updateMyProfile);
  const fetchPrefs = useServerFn(getMyPreferences);
  const clearPrefs = useServerFn(clearMyPreferences);

  const { data: profile, isPending } = useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchProfile(),
  });
  const { data: prefs } = useQuery({ queryKey: ["preferences"], queryFn: () => fetchPrefs() });
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => {
    if (profile && !form)
      setForm({
        name: profile.name,
        dietary_preference: profile.dietary_preference,
        allergens: profile.allergens,
        default_budget: profile.default_budget,
        street: profile.delivery_address?.street ?? "",
        area: profile.delivery_address?.city ?? "",
        state: profile.delivery_address?.state ?? "",
        pincode: profile.delivery_address?.pincode ?? "",
      });
  }, [profile, form]);

  const save = useMutation({
    mutationFn: ({ street, area, state, pincode, ...f }: Form) =>
      saveProfile({
        data: {
          ...f,
          name: f.name.trim() || "You",
          delivery_address: { label: "Home", street, city: area, state, pincode },
        },
      }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Profile updated!");
      queryClient.setQueryData(["profile"], res.data);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["restaurants"] }),
        queryClient.invalidateQueries({ queryKey: ["menu"] }),
      ]);
    },
    onError: () => toast.error("Update failed"),
  });

  const clear = useMutation({
    mutationFn: () => clearPrefs(),
    onSuccess: async () => {
      toast.success("Preferences cleared");
      await queryClient.invalidateQueries({ queryKey: ["preferences"] });
    },
    onError: () => toast.error("Could not clear preferences"),
  });

  if (isPending || !form)
    return <div className="animate-pulse p-8 text-muted-foreground">Loading profile...</div>;

  return (
    <div className="max-w-2xl p-4 sm:p-8">
      <h1 className="font-display mb-8 text-3xl font-bold text-foreground">Your Profile</h1>

      <div className="surface mb-6 space-y-6 p-6">
        <div>
          <label htmlFor="name" className="mb-2 block text-sm font-medium text-foreground/80">
            Name
          </label>
          <input
            id="name"
            className="input-field"
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div>
          <p className="mb-3 text-sm font-medium text-foreground/80">Dietary Preference</p>
          <DietPicker
            value={form.dietary_preference}
            onChange={(d) => setForm({ ...form, dietary_preference: d })}
          />
        </div>
        <div>
          <p className="mb-3 text-sm font-medium text-foreground/80">Allergens</p>
          <AllergenPicker
            value={form.allergens}
            onChange={(a) => setForm({ ...form, allergens: a })}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="budget" className="mb-2 block text-sm font-medium text-foreground/80">
              Default Budget (₹)
            </label>
            <input
              id="budget"
              type="number"
              className="input-field"
              min={0}
              value={form.default_budget}
              onChange={(e) =>
                setForm({ ...form, default_budget: Math.max(0, Number(e.target.value)) })
              }
            />
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-foreground/80">Delivery address</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["street", "House and street"],
                ["area", "Town or city"],
                ["state", "State"],
                ["pincode", "PIN code"],
              ] as const
            ).map(([key, label]) => (
              <input
                key={key}
                aria-label={label}
                placeholder={label}
                className="input-field"
                maxLength={key === "pincode" ? 12 : 100}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            ))}
          </div>
        </div>
        <button onClick={() => save.mutate(form)} disabled={save.isPending} className="btn-primary">
          <Save size={16} />
          {save.isPending ? "Saving..." : "Save changes"}
        </button>
      </div>

      <div className="surface mb-6 p-6">
        <h2 className="mb-3 font-semibold text-foreground">Your location</h2>
        <LocationPicker current={profile?.location_label ?? profile?.city ?? ""} />
      </div>

      <McpAccess />

      {prefs?.last_order_summary && (
        <div className="surface p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-foreground">Preference Memory</h2>
            <button
              onClick={() => clear.mutate()}
              disabled={clear.isPending}
              className="flex items-center gap-1.5 text-xs text-destructive hover:opacity-80"
            >
              <Trash2 size={12} />
              Clear
            </button>
          </div>
          <div className="text-sm text-foreground/80">
            <span className="text-primary-soft">Last ordered from:</span>{" "}
            {prefs.last_order_summary.restaurant_name}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {prefs.last_order_summary.items.slice(0, 3).join(", ")}
          </div>
        </div>
      )}
    </div>
  );
}
