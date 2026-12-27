export const formatPrice = (amount: number) => `₹${amount.toFixed(2)}`;

export function formatEta(minutes?: number | null): string {
  if (!minutes) return "TBD";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const SPICE: Record<string, string> = {
  not_spicy: "",
  mild: "🌶",
  medium: "🌶🌶",
  hot: "🌶🌶🌶",
  very_hot: "🌶🌶🌶🌶",
};
export const spiceIcon = (level: string) => SPICE[level] ?? "🌶🌶";

const STATUS_LABEL: Record<string, string> = {
  PLACED: "Order Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
export const orderStatusLabel = (status: string) => STATUS_LABEL[status] ?? status;

export function timeAgo(dateStr: string): string {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
