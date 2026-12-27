import { useState } from "react";
import { CheckCircle, ChevronRight, Loader2, ShoppingCart } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCart } from "@/hooks/use-cart";
import { formatEta, formatPrice } from "@/lib/format";
import { getMyProfile } from "@/lib/twiggy.functions";
import type { OrderPreview } from "@/lib/twiggy/service.server";

export function CartPanel({ onOrderPlaced }: { onOrderPlaced?: (orderId: string) => void }) {
  const { cart, updateItem, previewOrder, placeOrder } = useCart();
  const fetchProfile = useServerFn(getMyProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [approved, setApproved] = useState(false);

  const data = cart.data;
  const busy = updateItem.isPending || previewOrder.isPending || placeOrder.isPending;

  if (!data || data.items.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-secondary">
          <ShoppingCart size={24} className="text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">Your cart is empty</p>
        <p className="mt-1 text-xs text-muted-foreground/70">Ask Genie to add items for you</p>
      </div>
    );
  }

  const budgetRemaining = profile ? profile.default_budget - data.total : 0;
  const changeQty = (dishId: string, quantity: number) => {
    setPreview(null);
    updateItem.mutate({ dishId, quantity });
  };

  const handlePreview = async () => {
    const res = await previewOrder.mutateAsync();
    setApproved(false);
    if (res.ok) setPreview(res.data);
  };

  const handlePlace = async () => {
    if (!preview) return;
    const res = await placeOrder.mutateAsync({
      confirmationId: preview.confirmation_id,
      approveOverBudget: approved,
    });
    setPreview(null);
    if (res.ok) onOrderPlaced?.(res.data.id);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Live Cart</h2>
          <span className="text-sm font-bold text-primary-soft">{formatPrice(data.total)}</span>
        </div>
        {data.restaurant_name && (
          <p className="mt-0.5 text-xs text-muted-foreground">{data.restaurant_name}</p>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-3">
        {data.items.map((item) => (
          <div key={item.dish_id} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-foreground">{item.dish_name}</div>
              <div className="text-xs text-muted-foreground">
                {formatPrice(item.unit_price)} × {item.quantity}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                aria-label={`Remove one ${item.dish_name}`}
                disabled={busy}
                onClick={() => changeQty(item.dish_id, item.quantity - 1)}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-sm text-foreground transition-colors hover:bg-input disabled:opacity-50"
              >
                −
              </button>
              <span className="w-5 text-center text-sm text-foreground">{item.quantity}</span>
              <button
                aria-label={`Add one ${item.dish_name}`}
                disabled={busy || item.quantity >= 50}
                onClick={() => changeQty(item.dish_id, item.quantity + 1)}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-sm text-foreground transition-colors hover:bg-input disabled:opacity-50"
              >
                +
              </button>
            </div>
            <div className="w-20 shrink-0 text-right text-sm font-medium text-foreground">
              {formatPrice(item.unit_price * item.quantity)}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2 border-t border-border px-5 py-4">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Subtotal</span>
          <span>{formatPrice(data.subtotal)}</span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Delivery</span>
          <span>{formatPrice(data.delivery_fee)}</span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Platform fee</span>
          <span>{formatPrice(data.platform_fee)}</span>
        </div>
        <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
          <span>Total</span>
          <span>{formatPrice(data.total)}</span>
        </div>
        {profile && (
          <div
            className={`mt-1 text-xs font-medium ${budgetRemaining < 0 ? "text-destructive" : "text-success"}`}
          >
            {budgetRemaining < 0
              ? `⚠ Exceeds budget by ${formatPrice(Math.abs(budgetRemaining))}`
              : `✓ ${formatPrice(budgetRemaining)} within budget`}
          </div>
        )}
      </div>

      <div className="px-5 pb-5">
        {!preview ? (
          <button onClick={handlePreview} disabled={busy} className="btn-primary w-full">
            {previewOrder.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <ChevronRight size={16} />
            )}
            Preview Order
          </button>
        ) : (
          <div className="space-y-3">
            <div className="surface space-y-1 p-3 text-xs text-muted-foreground">
              <div className="mb-2 text-sm font-medium text-foreground">Order Preview</div>
              <div className="flex justify-between">
                <span>Total</span>
                <span className="font-bold text-foreground">{formatPrice(preview.total)}</span>
              </div>
              <div className="flex justify-between">
                <span>ETA</span>
                <span>{formatEta(preview.estimated_delivery_minutes)}</span>
              </div>
              {preview.warnings.map((w) => (
                <p key={w} className="pt-1 text-warning">
                  ⚠ {w}
                </p>
              ))}
              <div className="mt-1 text-xs text-primary-soft">
                Confirmation expires in 10 minutes
              </div>
            </div>
            {preview.needs_budget_approval && (
              <label className="flex items-start gap-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                />
                <span>I approve spending {formatPrice(preview.total)} on this order.</span>
              </label>
            )}
            <button
              onClick={handlePlace}
              disabled={busy || (preview.needs_budget_approval && !approved)}
              className="btn-primary w-full bg-success! text-background!"
            >
              {placeOrder.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CheckCircle size={16} />
              )}
              Confirm & Place Order
            </button>
            <button onClick={() => setPreview(null)} className="btn-secondary w-full py-2">
              Back to Cart
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
