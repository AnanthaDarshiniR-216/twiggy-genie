import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Package } from "lucide-react";
import { formatPrice, orderStatusLabel, timeAgo } from "@/lib/format";
import { listMyOrders } from "@/lib/twiggy.functions";

export const Route = createFileRoute("/_authenticated/app/orders/")({
  head: () => ({ meta: [{ title: "My Orders — Twiggy Genie" }] }),
  component: OrderHistoryPage,
});

const statusColor = (status: string) =>
  status === "DELIVERED"
    ? "text-success"
    : status === "CANCELLED"
      ? "text-destructive"
      : status === "OUT_FOR_DELIVERY"
        ? "text-warning"
        : "text-primary-soft";

function OrderHistoryPage() {
  const fetchOrders = useServerFn(listMyOrders);
  const { data, isPending, isError } = useQuery({
    queryKey: ["orders"],
    queryFn: () => fetchOrders(),
    refetchInterval: 15000,
  });

  if (isPending)
    return <div className="animate-pulse p-8 text-muted-foreground">Loading orders...</div>;
  if (isError) return <div className="p-8 text-destructive">Could not load your orders.</div>;

  return (
    <div className="p-4 sm:p-8">
      <h1 className="font-display mb-8 text-3xl font-bold text-foreground">My Orders</h1>
      {data.orders.length === 0 ? (
        <div className="py-24 text-center">
          <Package size={40} className="mx-auto mb-4 text-muted-foreground/40" />
          <p className="text-muted-foreground">No orders yet</p>
          <p className="mt-1 text-sm text-muted-foreground/70">
            Start a conversation with Genie to order food
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.orders.map((order) => (
            <Link
              key={order.id}
              to="/app/orders/$id"
              params={{ id: order.id }}
              className="surface group flex items-center gap-4 p-5 transition-all hover:border-primary/30"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-xl">
                🍽️
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 truncate text-sm font-semibold text-foreground">
                  {order.restaurant_name}
                </div>
                <div className="mb-2 truncate text-xs text-muted-foreground">
                  {order.items
                    .slice(0, 3)
                    .map((i) => i.dish_name)
                    .join(", ")}
                  {order.items.length > 3 && ` +${order.items.length - 3} more`}
                </div>
                <div className="flex items-center gap-4">
                  <span className={`text-xs font-medium ${statusColor(order.status)}`}>
                    {orderStatusLabel(order.status)}
                  </span>
                  <span className="text-xs text-muted-foreground/70">
                    {timeAgo(order.placed_at)}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="font-bold text-foreground">{formatPrice(order.total)}</span>
                <ChevronRight
                  size={16}
                  className="text-muted-foreground/50 transition-colors group-hover:text-primary-soft"
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
