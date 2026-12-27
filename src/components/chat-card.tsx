import { useState } from "react";
import { PlaceCard } from "@/components/place-card";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/format";
import type { ChatCard } from "@/lib/twiggy/agent.server";
import type { OrderPreview } from "@/lib/twiggy/service.server";

function PreviewCard({
  preview,
  onPlaced,
}: {
  preview: OrderPreview;
  onPlaced: (orderId: string) => void;
}) {
  const { placeOrder } = useCart();
  const [approved, setApproved] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setError("");
    try {
      const res = await placeOrder.mutateAsync({
        confirmationId: preview.confirmation_id,
        approveOverBudget: approved,
      });
      if (!res.ok) return setError(res.error);
      setDone(true);
      onPlaced(res.data.id);
    } catch {
      setError("Could not place the order.");
    }
  };

  return (
    <div className="surface w-full max-w-md p-4 text-sm">
      <p className="font-semibold text-foreground">{preview.restaurant_name}</p>
      <ul className="my-2 space-y-1 text-muted-foreground">
        {preview.items.map((i) => (
          <li key={i.dish_id} className="flex justify-between gap-3">
            <span>
              {i.quantity} × {i.dish_name}
            </span>
            <span>{formatPrice(i.unit_price * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
        <span>Total with fees</span>
        <span>{formatPrice(preview.total)}</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        About {preview.estimated_delivery_minutes} min ·{" "}
        {preview.delivery_address ?? "No delivery address saved"}
      </p>
      {preview.warnings.map((w) => (
        <p key={w} className="mt-2 text-xs text-destructive">
          {w}
        </p>
      ))}
      {preview.needs_budget_approval && !done && (
        <label className="mt-2 flex gap-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={approved}
            onChange={(e) => setApproved(e.target.checked)}
          />
          I approve spending {formatPrice(preview.total)}.
        </label>
      )}
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <button
        onClick={confirm}
        disabled={done || placeOrder.isPending || (preview.needs_budget_approval && !approved)}
        className="btn-primary mt-3 w-full py-2.5"
      >
        {done ? "Order placed" : "Confirm & place order"}
      </button>
    </div>
  );
}

export function ChatCardView({
  card,
  onPlaced,
}: {
  card: ChatCard;
  onPlaced: (orderId: string) => void;
}) {
  if (card.kind === "preview") return <PreviewCard preview={card.preview} onPlaced={onPlaced} />;
  return (
    <div className="w-full space-y-2">
      <p className="text-xs text-muted-foreground">
        Near {card.near} · Google Maps · discovery only, not orderable
      </p>
      {card.places.slice(0, 6).map((p) => (
        <PlaceCard key={p.id} place={p} />
      ))}
    </div>
  );
}
