import { CITIES } from "@/lib/twiggy/rules";
import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { BrandName } from "@/components/brand";
import { AllergenPicker, DietPicker } from "@/components/profile-fields";
import { supabase } from "@/integrations/supabase/client";
import type { Diet } from "@/lib/twiggy/rules";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create your account — Twiggy Genie" },
      {
        name: "description",
        content: "Set your diet, allergens and budget, then start ordering with Genie.",
      },
      { property: "og:title", content: "Create your account — Twiggy Genie" },
      {
        property: "og:description",
        content: "Set your diet, allergens and budget, then start ordering with Genie.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    dietary_preference: "nonveg" as Diet,
    allergens: [] as string[],
    default_budget: 500,
    city: "Bengaluru",
  });
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: `${window.location.origin}/app/chat`,
        data: {
          name: form.name.trim(),
          dietary_preference: form.dietary_preference,
          allergens: form.allergens,
          default_budget: form.default_budget,
          city: form.city,
        },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message || "Registration failed");
      return;
    }
    if (data.session) {
      toast.success("Welcome to Twiggy Genie! 🧞");
      await navigate({ to: "/app/chat" });
    } else {
      setSentTo(form.email);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg">
        <Link to="/" className="mb-8 flex justify-center">
          <BrandName />
        </Link>

        {sentTo ? (
          <div className="surface p-8 text-center">
            <MailCheck size={36} className="mx-auto mb-4 text-primary-soft" />
            <h1 className="font-display mb-2 text-2xl font-bold text-foreground">
              Check your email
            </h1>
            <p className="text-sm text-muted-foreground">
              We sent a confirmation link to <span className="text-foreground">{sentTo}</span>. Open
              it to finish creating your account, then sign in.
            </p>
            <Link to="/login" className="btn-secondary mt-6">
              Go to sign in
            </Link>
          </div>
        ) : (
          <div className="surface p-6 sm:p-8">
            <h1 className="font-display mb-2 text-2xl font-bold text-foreground">
              Create your account
            </h1>
            <p className="mb-8 text-sm text-muted-foreground">
              Set up your profile for personalized AI recommendations
            </p>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="name"
                    className="mb-2 block text-sm font-medium text-foreground/80"
                  >
                    Full Name
                  </label>
                  <input
                    id="name"
                    className="input-field"
                    placeholder="Your name"
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-medium text-foreground/80"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    className="input-field"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-medium text-foreground/80"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    className="input-field"
                    placeholder="Min 6 characters"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                    minLength={6}
                  />
                </div>
              </div>

              <div>
                <p className="mb-3 text-sm font-medium text-foreground/80">Dietary Preference</p>
                <DietPicker
                  value={form.dietary_preference}
                  onChange={(d) => setForm({ ...form, dietary_preference: d })}
                />
              </div>

              <div>
                <p className="mb-3 text-sm font-medium text-foreground/80">
                  Allergens (select all that apply)
                </p>
                <AllergenPicker
                  value={form.allergens}
                  onChange={(a) => setForm({ ...form, allergens: a })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="budget"
                    className="mb-2 block text-sm font-medium text-foreground/80"
                  >
                    Default Budget (₹)
                  </label>
                  <input
                    id="budget"
                    type="number"
                    className="input-field"
                    value={form.default_budget}
                    onChange={(e) => setForm({ ...form, default_budget: Number(e.target.value) })}
                    min={0}
                  />
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium text-foreground/80">City</p>
                  <input
                    aria-label="Town or city"
                    className="input-field"
                    list="towns"
                    placeholder="Any town or city"
                    required
                    maxLength={100}
                    value={form.city}
                    onChange={(e) => ((c) => setForm({ ...form, city: c }))(e.target.value)}
                  />
                  <datalist id="towns">
                    {CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? "Creating account..." : "Create account & start ordering"}
              </button>
            </form>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary-soft hover:text-primary">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
