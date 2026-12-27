import { z } from "zod";
import type { User } from "./auth.ts";
import * as s from "./service.ts";

const item = z.object({ dish_id: z.string(), name: z.string(), quantity: z.number(), price: z.number() });
const cart = { items: z.array(item), total: z.number() };
const order = { order_id: z.string(), status: z.string(), total: z.number() };
const dish = { dish_id: z.string(), name: z.string(), price: z.number(), spice_level: z.number() };
const tool = <I extends z.ZodRawShape>(description: string, input: I, output: z.ZodRawShape, run: (u: User, a: z.infer<z.ZodObject<I>>) => Promise<Record<string, unknown>>) =>
  ({ description, input, output, run: run as (u: User, a: any) => Promise<Record<string, unknown>> });

export const tools = {
  search_restaurants: tool("Search open restaurants near the user. Results already respect diet and allergies, so never put jain, veg or an allergy in any filter. query matches dish names only, so never use words like dessert, lunch or spicy. If nothing matches, search again with fewer filters.",
    { cuisine: z.enum(["South Indian","Chinese","Biryani","Street Food","Healthy","Desserts","North Indian","Seafood"]).optional(), query: z.string().optional(), veg_only: z.boolean().optional(), max_price: z.number().int().optional(), min_rating: z.number().optional(), max_eta: z.number().optional(), min_spice: z.number().int().min(1).max(5).optional() },
    { restaurants: z.array(z.object({ restaurant_id: z.string(), name: z.string(), cuisine: z.string(), rating: z.number(), dishes: z.array(z.object({ ...dish, eta_minutes: z.number() })) })) },
    (u, a) => s.search(u, a)),
  get_menu: tool("Safe dishes at one restaurant.", { restaurant_id: z.string() },
    { dishes: z.array(z.object(dish)), hidden_for_your_safety: z.number() }, (u, a) => s.menu(u, a.restaurant_id)),
  add_to_cart: tool("Add quantity of a dish. Negative quantity removes.", { dish_id: z.string(), quantity: z.number().int().default(1) }, cart, (u, a) => s.addToCart(u, a.dish_id, a.quantity)),
  view_cart: tool("Show the cart.", {}, cart, (u) => s.viewCart(u)),
  preview_order: tool("Preview the order. Show it to the user and wait for yes before place_order.", {},
    { ...cart, confirmation_id: z.string(), eta_minutes: z.number(), over_budget: z.boolean(), needs_large_order_approval: z.boolean() }, (u) => s.preview(u)),
  place_order: tool("Place the order only after the user said yes to the preview.", { confirmation_id: z.string().uuid(), approve_large_order: z.boolean().optional() }, order, (u, a) => s.placeOrder(u, a.confirmation_id, a.approve_large_order)),
  track_order: tool("Order status.", { order_id: z.string().uuid() }, order, (u, a) => s.track(u, a.order_id)),
  cancel_order: tool("Cancel an order before preparation.", { order_id: z.string().uuid() }, order, (u, a) => s.cancel(u, a.order_id)),
};
