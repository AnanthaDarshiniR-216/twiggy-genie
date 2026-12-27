import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Clock,
  MapPin,
  MessageCircle,
  Shield,
  Sparkles,
  Star,
  Wallet,
} from "lucide-react";
import { BrandName, SiteFooter } from "@/components/brand";
import { FoodImage, PHOTOS } from "@/components/food-image";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Twiggy Genie — your cravings, your constraints, one intelligent choice" },
      {
        name: "description",
        content:
          "Tell Genie what you feel like eating. It finds dishes that fit your diet, allergens and budget, and orders only after you confirm.",
      },
      { property: "og:title", content: "Twiggy Genie — order food by chatting" },
      {
        property: "og:description",
        content:
          "Tell Genie what you feel like eating. It finds dishes that fit your diet, allergens and budget, and orders only after you confirm.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

const features = [
  {
    icon: MessageCircle,
    title: "Natural Language Ordering",
    desc: 'Tell Genie what you want in plain English. "Spicy vegetarian under ₹300" just works.',
  },
  {
    icon: Shield,
    title: "Allergen & Dietary Safety",
    desc: "Every dish is checked against your allergens and dietary rules before it can reach your cart.",
  },
  {
    icon: Wallet,
    title: "Budget Aware",
    desc: "Genie keeps an eye on your budget and asks before going over it.",
  },
  {
    icon: Star,
    title: "Smart Recommendations",
    desc: "Genie remembers what you ordered and suggests dishes you'll actually love.",
  },
  {
    icon: Clock,
    title: "Live Order Tracking",
    desc: "Watch your order move from accepted to delivered as it happens.",
  },
  {
    icon: MapPin,
    title: "Find Food Anywhere",
    desc: "Discover real restaurants around any town with Google Maps.",
  },
];

const steps = [
  {
    step: "01",
    title: "Tell Genie what you want",
    desc: '"I want something crispy, vegetarian, under ₹300, no peanuts"',
  },
  {
    step: "02",
    title: "Genie finds the perfect match",
    desc: "Searches restaurants and checks allergens and dietary rules automatically",
  },
  {
    step: "03",
    title: "Review and confirm",
    desc: "See the full price breakdown and delivery time, and confirm before anything is placed",
  },
  {
    step: "04",
    title: "Track in real time",
    desc: "Status updates appear on your screen as your order progresses",
  },
];

function LandingPage() {
  const { session } = useAuth();
  return (
    <div className="min-h-screen bg-background">
      <nav className="flex items-center justify-between border-b border-border/50 px-4 py-5 sm:px-8">
        <BrandName />
        <div className="flex items-center gap-4">
          {session ? (
            <Link to="/app/chat" className="btn-primary py-2.5">
              Open Genie
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign in
              </Link>
              <Link to="/register" className="btn-primary py-2.5">
                Get Started
              </Link>
            </>
          )}
        </div>
      </nav>

      <section className="relative overflow-hidden px-4 pt-20 pb-28 text-center sm:px-8 sm:pt-24">
        <div
          className="pointer-events-none absolute top-24 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full"
          style={{ boxShadow: "0 0 260px 220px oklch(0.705 0.213 47.6 / 6%)" }}
        />
        <div className="animate-in fade-in slide-in-from-bottom-6 relative duration-700">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-medium text-primary-soft">
            <Sparkles size={14} />
            AI Food Intelligence Platform
          </div>
          <h1 className="font-display mb-6 text-4xl leading-tight font-bold text-foreground sm:text-6xl md:text-7xl">
            Your cravings.
            <br />
            <span className="text-brand">Your constraints.</span>
            <br />
            One intelligent choice.
          </h1>
          <p className="mx-auto mb-12 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Twiggy Genie is an AI-powered food ordering companion that understands your preferences,
            respects your restrictions, and orders the perfect meal — naturally.
          </p>
          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Link
              to={session ? "/app/chat" : "/register"}
              className="btn-primary px-8 py-4 text-base"
            >
              Start ordering with Genie
              <ArrowRight size={18} />
            </Link>
            {!session && (
              <Link to="/login" className="btn-secondary px-8 py-4 text-base">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="px-4 pb-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <FoodImage
            src={PHOTOS.hero}
            alt="A spread of Indian food"
            className="animate-in fade-in mb-6 h-56 w-full rounded-3xl duration-700 sm:h-80"
          />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {(
              [
                ["Biryani", PHOTOS.biryani],
                ["Dosa", PHOTOS.dosa],
                ["Parotta", PHOTOS.parotta],
                ["Dessert", PHOTOS.dessert],
              ] as const
            ).map(([name, src]) => (
              <Link
                key={name}
                to={session ? "/app/chat" : "/register"}
                className="surface group overflow-hidden transition-transform duration-300 hover:-translate-y-1"
              >
                <FoodImage
                  src={src}
                  alt={name}
                  className="h-36 w-full transition-transform duration-500 group-hover:scale-105"
                />
                <p className="p-3 font-semibold text-foreground">{name}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-28 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display mb-4 text-center text-3xl font-bold text-foreground sm:text-4xl">
            Built for the future of food
          </h2>
          <p className="mx-auto mb-16 max-w-xl text-center text-muted-foreground">
            Chat, discover and order, with your diet and budget in mind.
          </p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="surface p-6 transition-colors duration-300 hover:border-primary/40"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
                  <f.icon size={20} className="text-primary-soft" />
                </div>
                <h3 className="mb-2 font-semibold text-foreground">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-card/50 px-4 pb-28 sm:px-8">
        <div className="mx-auto max-w-4xl pt-24">
          <h2 className="font-display mb-16 text-center text-3xl font-bold text-foreground sm:text-4xl">
            How Genie works
          </h2>
          <div className="space-y-8">
            {steps.map((item) => (
              <div key={item.step} className="flex items-start gap-6">
                <div className="font-display w-16 shrink-0 text-4xl font-bold text-primary/40">
                  {item.step}
                </div>
                <div>
                  <h3 className="mb-1 text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
