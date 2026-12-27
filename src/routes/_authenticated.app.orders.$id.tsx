import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle, Circle, XCircle } from "lucide-react";
import { toast } from "sonner";
import { formatEta, formatPrice, orderStatusLabel } from "@/lib/format";
import { cancelMyOrder, getMyOrder } from "@/lib/twiggy.functions";
import { canCancel, type OrderStatus } from "@/lib/twiggy/rules";

export const Route = createFileRoute("/_authenticated/app/orders/$id")({
  head: () => ({ meta: [{ title: "Track order — Twiggy Genie" }] }),
  component: OrderTrackPage,
});

const STATUS_STEPS: OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

function OrderTrackPage() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const fetchOrder = useServerFn(getMyOrder);
  const cancel = useServerFn(cancelMyOrder);

  const { data, isPending, isError } = useQuery({
    queryKey: ["order", id],
    queryFn: () => fetchOrder({ data: { orderId: id } }),
    retry: false,
    // Live tracking: keep checking until the order is delivered or cancelled.
    refetchInterval: (q) => {
      const res = q.state.data;
      if (!res?.ok) return false;
      return res.data.status === "DELIVERED" || res.data.status === "CANCELLED" ? false : 5000;
    },
  });

  const cancelOrder = useMutation({
    mutationFn: () => cancel({ data: { orderId: id } }),
    onSuccess: async (res) => {
      if (!res.ok) toast.error(res.error);
      else toast.success("Order cancelled");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
      ]);
    },
    onError: () => toast.error("Could not cancel the order"),
  });

  const back = (
    <Link
      to="/app/orders"
      className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft size={16} />
      Back to orders
    </Link>
  );

  if (isPending)
    return <div className="animate-pulse p-8 text-muted-foreground">Loading order...</div>;
  if (isError || !data.ok)
    return (
      <div className="p-4 sm:p-8">
        {back}
        <p className="text-destructive">Order not found</p>
      </div>
    );

  const order = data.data;
  const activeIdx = STATUS_STEPS.indexOf(order.status);

  return (
    <div className="max-w-2xl p-4 sm:p-8">
      {back}
      <h1 className="font-display mb-1 text-2xl font-bold text-foreground">
        Order #{order.id.slice(-6).toUpperCase()}
      </h1>
      <p className="mb-8 text-sm text-muted-foreground">
        {order.restaurant_name}
        {order.status !== "DELIVERED" &&
        order.status !== "CANCELLED" &&
        order.estimated_delivery_minutes
          ? ` • arrives in about ${formatEta(order.estimated_delivery_minutes)}`
          : ""}
      </p>

      {order.status !== "CANCELLED" ? (
        <div
          className="surface mb-6 p-4 sm:p-6"
          aria-label={`Status: ${orderStatusLabel(order.status)}`}
        >
          <div className="flex items-start">
            {STATUS_STEPS.map((step, i) => (
              <div key={step} className="flex flex-1 items-start last:flex-none">
                <div className="flex w-14 flex-col items-center sm:w-16">
                  {activeIdx >= i ? (
                    <CheckCircle size={22} className="text-success" />
                  ) : (
                    <Circle size={22} className="text-muted-foreground/40" />
                  )}
                  <span
                    className={`mt-2 text-center text-[11px] leading-tight ${
                      activeIdx === i ? "font-semibold text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {orderStatusLabel(step)}
                  </span>
                </div>
                {i < STATUS_STEPS.length - 1 && (
                  <div
                    className={`mt-2.5 h-0.5 flex-1 ${activeIdx > i ? "bg-success" : "bg-accent"}`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="surface mb-6 border-destructive/30 p-6">
          <div className="flex items-center gap-3">
            <XCircle size={24} className="text-destructive" />
            <div>
              <div className="font-semibold text-destructive">Order Cancelled</div>
              {order.cancellation_reason && (
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {order.cancellation_reason}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="surface mb-4 p-5">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Items</h2>
        <div className="space-y-3">
          {order.items.map((item) => (
            <div key={item.dish_id} className="flex justify-between gap-4 text-sm">
              <span className="text-foreground/80">
                {item.dish_name} × {item.quantity}
              </span>
              <span className="font-medium text-foreground">{formatPrice(item.total_price)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2 border-t border-border pt-4">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Subtotal</span>
            <span>{formatPrice(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Delivery</span>
            <span>{formatPrice(order.delivery_fee)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Platform fee</span>
            <span>{formatPrice(order.platform_fee)}</span>
          </div>
          <div className="flex justify-between pt-1 text-sm font-bold text-foreground">
            <span>Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
        </div>
      </div>

      {canCancel(order.status) && (
        <button
          onClick={() => cancelOrder.mutate()}
          disabled={cancelOrder.isPending}
          className="text-sm text-destructive transition-opacity hover:opacity-80 disabled:opacity-50"
        >
          Cancel order
        </button>
      )}
    </div>
  );
}
