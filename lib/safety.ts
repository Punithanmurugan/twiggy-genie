// Every guardrail lives here so MCP tools and Genie share one set of rules.
export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
export type Profile = { diet: Diet; allergens: string[] };
export type Dish = { veg_type: "veg" | "egg" | "nonveg"; jain_friendly: boolean; allergens: string[] };

export const BIG_ORDER = 2000;

/** Returns why a dish is unsafe for this user, or null if it is allowed. */
export function blockReason(user: Profile, dish: Dish): string | null {
  const hit = dish.allergens.filter((a) => user.allergens.includes(a));
  if (hit.length) return `contains your allergen: ${hit.join(", ")}`;
  const allowed =
    user.diet === "nonveg" ||
    dish.veg_type === "veg" ||
    (user.diet === "eggetarian" && dish.veg_type === "egg");
  if (!allowed) return `not allowed on a ${user.diet} diet`;
  if (user.diet === "jain" && !dish.jain_friendly) return "not Jain friendly";
  return null;
}

/** Uses India time, because the server's clock is usually UTC. */
export function isOpen(r: { is_open: boolean; open_hours: string }, now = new Date()): boolean {
  if (!r.is_open) return false;
  const time = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
  const [from, to] = r.open_hours.split("-");
  // A window such as 18:00-02:00 crosses midnight.
  return from < to ? time >= from && time < to : time >= from || time < to;
}

/** Prep time plus straight-line travel at an assumed 20 km/h. */
export function etaMinutes(prep: number, a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h));
  return Math.ceil(prep + (km / 20) * 60);
}
