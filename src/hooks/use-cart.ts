import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  addCartItem,
  getMyCart,
  placeMyOrder,
  previewMyOrder,
  setCartItemQuantity,
} from "@/lib/twiggy.functions";

export const CART_KEY = ["cart"] as const;

export function useCart() {
  const queryClient = useQueryClient();
  const fetchCart = useServerFn(getMyCart);
  const add = useServerFn(addCartItem);
  const setQty = useServerFn(setCartItemQuantity);
  const preview = useServerFn(previewMyOrder);
  const place = useServerFn(placeMyOrder);

  const cart = useQuery({ queryKey: CART_KEY, queryFn: () => fetchCart() });

  const addItem = useMutation({
    mutationFn: (dishId: string) => add({ data: { dishId, quantity: 1 } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      queryClient.setQueryData(CART_KEY, res.data.cart);
      if (res.data.warnings.length) res.data.warnings.forEach((w) => toast.warning(w));
      else toast.success("Added to cart!");
    },
    onError: () => toast.error("Failed to add item"),
  });

  const updateItem = useMutation({
    mutationFn: (v: { dishId: string; quantity: number }) => setQty({ data: v }),
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
      else queryClient.setQueryData(CART_KEY, res.data.cart);
    },
    onError: () => toast.error("Failed to update cart"),
  });

  const previewOrder = useMutation({
    mutationFn: () => preview(),
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
    },
    onError: () => toast.error("Failed to preview order"),
  });

  const placeOrder = useMutation({
    mutationFn: (v: { confirmationId: string; approveOverBudget: boolean }) => place({ data: v }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Order placed successfully! 🎉");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: CART_KEY }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["preferences"] }),
      ]);
    },
    onError: () => toast.error("Failed to place order"),
  });

  return { cart, addItem, updateItem, previewOrder, placeOrder };
}
