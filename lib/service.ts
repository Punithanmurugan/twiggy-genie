import { db } from "./db.ts";
import { sha, type User } from "./auth.ts";
import { BIG_ORDER, blockReason, etaMinutes, isOpen } from "./safety.ts";

const DISH = `d.id,d.name,d.price,d.veg_type,d.jain_friendly,d.spice_level,d.allergens,d.prep_minutes,d.rating`;
const fail = (m: string): never => { throw new Error(m); };

export async function search(u: User, f: { cuisine?: string; query?: string; veg_only?: boolean; max_price?: number; min_rating?: number; max_eta?: number; min_spice?: number }) {
  // Only restaurants in the user's own area (about 50 km).
  const { rows } = await db.query(
    `select ${DISH},r.id rid,r.name rname,r.cuisine,r.rating rrating,r.lat,r.lng,r.is_open,r.open_hours
     from dishes d join restaurants r on r.id=d.restaurant_id
     where abs(r.lat-$1)<0.5 and abs(r.lng-$2)<0.5
       and ($3::text is null or r.cuisine ilike $3) and ($4::text is null or d.name ilike '%'||$4||'%')
       and ($5::int is null or d.price<=$5) and ($6::real is null or r.rating>=$6) and ($7::int is null or d.spice_level>=$7)
     order by r.rating desc, d.rating desc`,
    [u.lat, u.lng, f.cuisine ?? null, f.query ?? null, f.max_price ?? null, f.min_rating ?? null, f.min_spice ?? null]);
  const found = new Map<string, any>();
  for (const d of rows) {
    const eta = etaMinutes(d.prep_minutes, d, u);
    if (!isOpen(d) || blockReason(u, d) || (f.veg_only && d.veg_type !== "veg") || eta > (f.max_eta ?? Infinity)) continue;
    const r = found.get(d.rid) ?? { restaurant_id: d.rid, name: d.rname, cuisine: d.cuisine, rating: d.rrating, dishes: [] };
    if (r.dishes.length < 3) r.dishes.push({ dish_id: d.id, name: d.name, price: d.price, spice_level: d.spice_level, eta_minutes: eta });
    found.set(d.rid, r);
  }
  return { restaurants: [...found.values()].slice(0, 8) };
}

export async function menu(u: User, restaurantId: string) {
  const { rows } = await db.query(`select ${DISH} from dishes d where restaurant_id=$1 order by d.id`, [restaurantId]);
  if (!rows.length) fail("Restaurant not found");
  const safe = rows.filter((d) => !blockReason(u, d));
  return { dishes: safe.map((d) => ({ dish_id: d.id, name: d.name, price: d.price, spice_level: d.spice_level })), hidden_for_your_safety: rows.length - safe.length };
}

async function lines(u: User) {
  const { rows } = await db.query(
    `select ${DISH},c.quantity,r.id rid,r.lat,r.lng,r.is_open,r.open_hours from cart_items c
     join dishes d on d.id=c.dish_id join restaurants r on r.id=d.restaurant_id where c.user_id=$1 order by d.id`, [u.id]);
  return rows;
}
export async function viewCart(u: User) {
  const items = (await lines(u)).map((d) => ({ dish_id: d.id, name: d.name, quantity: d.quantity, price: d.price }));
  return { items, total: items.reduce((s, i) => s + i.price * i.quantity, 0) };
}

/** Adds to the current quantity. A negative number removes. */
export async function addToCart(u: User, dishId: string, quantity: number) {
  const { rows } = await db.query(`select ${DISH},r.id rid,r.is_open,r.open_hours from dishes d join restaurants r on r.id=d.restaurant_id where d.id=$1`, [dishId]);
  const d = rows[0] ?? fail("Dish not found");
  const cart = await lines(u);
  const next = (cart.find((c) => c.id === dishId)?.quantity ?? 0) + quantity;
  if (next <= 0) await db.query(`delete from cart_items where user_id=$1 and dish_id=$2`, [u.id, dishId]);
  else {
    const reason = blockReason(u, d);
    if (reason) fail(`Not added: ${d.name} ${reason}`);
    if (!isOpen(d)) fail("This restaurant is closed");
    if (cart.some((c) => c.rid !== d.rid)) fail("Cart has another restaurant's items. Remove them first.");
    if (next > 50) fail("Maximum 50 of one dish");
    await db.query(`insert into cart_items values ($1,$2,$3) on conflict (user_id,dish_id) do update set quantity=$3`, [u.id, dishId, next]);
  }
  return viewCart(u);
}

async function checkCart(u: User) {
  const cart = await lines(u);
  if (!cart.length) fail("Cart is empty");
  for (const d of cart) {
    const reason = blockReason(u, d);
    if (reason) fail(`${d.name} ${reason}`);
    if (!isOpen(d)) fail("This restaurant is closed");
  }
  const total = cart.reduce((s, d) => s + d.price * d.quantity, 0);
  const hash = sha(JSON.stringify(cart.map((d) => [d.id, d.quantity, d.price])));
  return { cart, total, hash };
}
export async function preview(u: User) {
  const { cart, total, hash } = await checkCart(u);
  const { rows } = await db.query(`insert into confirmations (user_id,cart_hash,expires_at) values ($1,$2,now()+interval '10 minutes') returning id`, [u.id, hash]);
  return {
    confirmation_id: rows[0].id, items: cart.map((d) => ({ dish_id: d.id, name: d.name, quantity: d.quantity, price: d.price })), total,
    eta_minutes: Math.max(...cart.map((d) => etaMinutes(d.prep_minutes, d, u))),
    over_budget: total > u.budget, needs_large_order_approval: total > BIG_ORDER,
  };
}
export async function placeOrder(u: User, id: string, approvedLarge?: boolean) {
  const { cart, total, hash } = await checkCart(u);
  if (total > BIG_ORDER && !approvedLarge) fail(`Total ₹${total} is above ₹${BIG_ORDER}. Ask the user again, then set approve_large_order.`);
  const c = await db.connect();
  try {
    await c.query("begin");
    // One statement checks and uses the id, so it cannot be used twice.
    const used = await c.query(`update confirmations set used_at=now() where id=$1 and user_id=$2 and cart_hash=$3 and used_at is null and expires_at>now()`, [id, u.id, hash]);
    if (used.rowCount !== 1) fail("Invalid, expired or outdated confirmation id. Call preview_order again.");
    const { rows } = await c.query(`insert into orders (user_id,restaurant_id,items,total) values ($1,$2,$3,$4) returning id`,
      [u.id, cart[0].rid, JSON.stringify(cart.map((d) => ({ dish_id: d.id, name: d.name, quantity: d.quantity }))), total]);
    await c.query(`delete from cart_items where user_id=$1`, [u.id]);
    await c.query("commit");
    return { order_id: rows[0].id, status: "PLACED", total };
  } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
}
export async function track(u: User, orderId: string) {
  const { rows } = await db.query(`select total,cancelled_at,extract(epoch from now()-placed_at)/60 as min from orders where id=$1 and user_id=$2`, [orderId, u.id]);
  const o = rows[0] ?? fail("Order not found");
  const m = Number(o.min);
  const status = o.cancelled_at ? "CANCELLED" : m < 1 ? "PLACED" : m < 3 ? "ACCEPTED" : m < 8 ? "PREPARING" : m < 15 ? "OUT_FOR_DELIVERY" : "DELIVERED";
  return { order_id: orderId, status, total: o.total as number };
}
export async function cancel(u: User, orderId: string) {
  const o = await track(u, orderId);
  if (!["PLACED", "ACCEPTED"].includes(o.status)) fail(`Cannot cancel an order that is ${o.status}`);
  await db.query(`update orders set cancelled_at=now() where id=$1 and user_id=$2`, [orderId, u.id]);
  return { ...o, status: "CANCELLED" };
}
