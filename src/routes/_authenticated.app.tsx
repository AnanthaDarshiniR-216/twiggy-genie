import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LogOut, MapPin, MessageCircle, ShoppingBag, User, UtensilsCrossed } from "lucide-react";
import { BrandMark, CREATOR } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/twiggy.functions";

export const Route = createFileRoute("/_authenticated/app")({
  component: AppLayout,
});

const navItems = [
  { to: "/app/chat", icon: MessageCircle, label: "Genie Chat" },
  { to: "/app/restaurants", icon: UtensilsCrossed, label: "Restaurants" },
  { to: "/app/nearby", icon: MapPin, label: "Nearby" },
  { to: "/app/orders", icon: ShoppingBag, label: "My Orders" },
  { to: "/app/profile", icon: User, label: "Profile" },
] as const;

const DIET_LABEL: Record<string, string> = {
  veg: "Vegetarian",
  nonveg: "Non-vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
};

function AppLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const handleLogout = async () => {
    await supabase.auth.signOut();
    queryClient.clear();
    await navigate({ to: "/" });
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background md:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="flex items-center gap-3 border-b border-border px-6 py-5">
          <BrandMark />
          <div>
            <div className="font-display text-lg leading-tight font-bold text-foreground">
              Twiggy
            </div>
            <div className="text-xs font-medium tracking-widest text-primary-soft uppercase">
              Genie
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map(({ to, icon: Icon, label }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-sm font-medium text-muted-foreground transition-all duration-200 hover:bg-secondary hover:text-foreground"
              activeProps={{
                className: "border-primary/25! bg-primary/15! text-primary-soft!",
              }}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border px-4 py-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="bg-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-primary-foreground">
              {profile?.name?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-foreground">
                {profile?.name || "You"}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {profile ? (DIET_LABEL[profile.dietary_preference] ?? "") : ""}
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut size={15} />
            Sign out
          </button>
          <Link to="/about" className="mt-2 block px-3 text-xs text-muted-foreground underline">
            Created by {CREATOR}
          </Link>
        </div>
      </aside>

      <main className="min-h-0 flex-1 overflow-auto">
        <Outlet />
      </main>

      <nav className="flex shrink-0 border-t border-border bg-card md:hidden">
        {navItems.map(({ to, icon: Icon, label }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground"
            activeProps={{ className: "text-primary-soft!" }}
          >
            <Icon size={18} />
            <span className="truncate">{label}</span>
          </Link>
        ))}
        <button
          onClick={handleLogout}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground"
        >
          <LogOut size={18} />
          <span className="truncate">Sign out</span>
        </button>
      </nav>
    </div>
  );
}
