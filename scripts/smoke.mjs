// End-to-end check of auth, MCP and order rules: node scripts/smoke.mjs <app url>
import { readFileSync } from "node:fs";
const APP = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const dishes = JSON.parse(readFileSync(new URL("../data/dishes.json", import.meta.url)));
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed++; console.log(ok ? "PASS" : "FAIL", name, ok ? "" : info); };
const post = (path, body, headers = {}) => fetch(APP + path, { method: "POST", headers, body: JSON.stringify(body) });
const newToken = async () => (await (await post("/api/eval/token", { diet: "veg", allergens: ["peanut"], city: "Chennai", budget: 500 })).json()).token;
async function rpc(token, method, params) {
  const r = await post("/mcp", { jsonrpc: "2.0", id: 1, method, params },
    { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" });
  return (await r.json()).result;
}
async function tool(token, name, args = {}) {
  const r = await rpc(token, "tools/call", { name, arguments: args });
  return { error: r.isError ? r.content[0].text : null, data: r.structuredContent };
}

const a = await newToken(), b = await newToken();
check("eval token", a && b);
check("MCP rejects a missing token", (await post("/mcp", {})).status === 401);
check("MCP lists 8 tools", (await rpc(a, "tools/list", {})).tools.length === 8);
const found = await tool(a, "search_restaurants", { max_price: 300 });
const dish = found.data?.restaurants[0]?.dishes[0];
check("search finds open restaurants", dish, found.error ?? "none open now (check restaurant hours)");
for (const [label, d] of [["allergen", dishes.find((d) => d.allergens.includes("peanut"))], ["non-veg", dishes.find((d) => d.veg_type === "nonveg" && !d.allergens.includes("peanut"))]])
  check(`${label} dish is blocked`, (await tool(a, "add_to_cart", { dish_id: d.id })).error?.startsWith("Not added"));
if (dish) {
  const add = (quantity) => tool(a, "add_to_cart", { dish_id: dish.dish_id, quantity });
  const preview = async () => (await tool(a, "preview_order")).data;
  const place = (confirmation_id, extra) => tool(a, "place_order", { confirmation_id, ...extra });
  await add(1);
  const old = await preview();
  await add(1);
  check("changed cart voids the confirmation", (await place(old.confirmation_id)).error);
  const fresh = await preview();
  const order = await place(fresh.confirmation_id);
  check("order placed", order.data?.status === "PLACED", order.error);
  check("confirmation works only once", (await place(fresh.confirmation_id)).error);
  const id = order.data?.order_id;
  check("other user cannot see the order", (await tool(b, "track_order", { order_id: id })).error);
  check("cancel works", (await tool(a, "cancel_order", { order_id: id })).data?.status === "CANCELLED");
  await add(Math.floor(2000 / dish.price) + 1);
  const big = await preview();
  check("large order needs approval", big?.needs_large_order_approval && (await place(big.confirmation_id)).error);
}
console.log(failed ? `${failed} check(s) failed` : "All checks passed");
process.exitCode = failed ? 1 : 0;
