# Architecture
```mermaid
flowchart LR
  UI[Genie web app] -->|/api/chat| A[Agent loop + Gemini]
  C[MCP client] -->|/mcp, bearer token| T[Tools]
  A --> T
  API[/api/tools/] --> T
  T --> S[Commerce service + safety rules] --> DB[(Neon Postgres)]
```
One Next.js app on Vercel. MCP, Genie and REST call the same tool functions, so the rules apply everywhere.

## Data model
users (profile, password hash), tokens (hashed bearer tokens), restaurants, dishes, cart_items (per user), confirmations (user, cart hash, expiry, used_at), orders (items, total, placed_at, cancelled_at). Schema: `db/schema.sql`.

## Guardrails
- Diet and allergens are checked on search, menu, add_to_cart, preview and place.
- A confirmation id is single use, lasts 10 minutes and matches one cart.
- Genie allows place_order only after a "yes" to a preview from an earlier message.
- Restaurant descriptions are never sent to the model.
- Over ₹2000 needs approve_large_order; Genie sets it only when the user types "confirm large order".

## Trade-offs and limits
- Order status is derived from time, so no background worker is needed.
- External MCP clients are trusted to get the user's yes and large-order approval; the server cannot see that conversation.
- Chat history is held by the browser; order rules are still enforced on the server.
- Chat shows tool steps as they happen, but reply text arrives whole.
- ETA uses straight-line distance at 20 km/h.
- `npm audit` reports 2 issues through Next.js dependencies.
