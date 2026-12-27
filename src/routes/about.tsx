import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandName, CREATOR, SiteFooter } from "@/components/brand";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: `About — Twiggy Genie by ${CREATOR}` }] }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <nav className="px-4 py-5 sm:px-8">
        <Link to="/">
          <BrandName />
        </Link>
      </nav>
      <main className="mx-auto max-w-2xl flex-1 space-y-4 px-4 py-10 text-muted-foreground">
        <h1 className="font-display text-3xl font-bold text-foreground">About Twiggy Genie</h1>
        <p>
          Twiggy Genie is created by <strong className="text-foreground">{CREATOR}</strong>: an AI
          food-ordering assistant that respects your diet, allergens and budget.
        </p>
        <p>
          Restaurants under “Nearby” come live from Google Maps and are for discovery only. Ordering
          uses a demo catalogue, and orders are simulated.
        </p>
        <p>
          Always check allergens with a restaurant before eating; catalogue data may be incomplete.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
