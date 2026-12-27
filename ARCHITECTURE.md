# Architecture

Twiggy Genie by DarshiniRagu: food ordering by chat and over MCP. Orders are simulated.

## Diagram

```mermaid
flowchart LR
  B[Browser: React] -->|server functions| S[Ordering service and rules]
  B -->|/api/chat, streamed| G[Genie agent]
  C[External MCP client] -->|/mcp, Bearer token| M[MCP server]
  G --> T[Shared tools]
  M --> T
  T --> S
  T --> P[Places service]
  S --> D[(Supabase Postgres)]
  P --> Maps[Google Places and Geocoding]
  G --> AI[Lovable AI Gateway]
```

## Where things live

| Part | File |
| --- | --- |
| Pure rules: diet, allergens, budget, consent, order status | `src/lib/twiggy/rules.ts` |
| Database reads and writes | `src/lib/twiggy/service.server.ts` |
| AI loop and tool definitions | `src/lib/twiggy/agent.server.ts` |
| MCP server and tokens | `src/lib/twiggy/mcp.server.ts`, `mcp-token.server.ts` |
| Google Maps | `src/lib/twiggy/places.server.ts` |
| Usage limits | `src/lib/twiggy/limits.server.ts` |

## Data model

```mermaid
erDiagram
  profiles ||--o| carts : has
  profiles ||--o{ order_confirmations : previews
  profiles ||--o{ orders : places
  restaurants ||--o{ dishes : serves
  restaurants ||--o{ orders : receives
```

- `profiles`: diet, allergens, budget, location, delivery address.
- `restaurants`, `dishes`: the ordering catalogue.
- `carts`: one per user, one restaurant at a time, items as JSON.
- `order_confirmations`: single-use preview, expires in 10 minutes, tied to the cart contents.
- `orders`: copy of items and totals at the time of ordering.
- `conversations` and preferences keep chat history and memory.

## Order flow

1. Items are added to the cart after diet and allergen checks.
2. A preview creates a confirmation ID.
3. Placing rechecks the confirmation, the cart and the current menu, then claims the ID once.
4. Status is calculated from the time since the order was placed.

In chat, the server also requires the user's own "yes" directly after the preview.

## MCP

Streamable HTTP, stateless, JSON responses. Tools: `search_restaurants`, `get_menu`, `add_to_cart`,
`view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`, plus
`update_cart_item` and `find_nearby_places`. Each request carries a signed per-user token.

## Trade-offs

- Signed tokens need no database table, but one token cannot be revoked on its own.
- Over MCP the server cannot prove a human approved; it relies on the client's tool approval.
  Over-budget orders are refused there.
- Order status is derived from time: simple, but not real delivery tracking.
- Google Maps results are discovery only, so no menu or price is ever invented.
- Usage limits fall back to per-server memory if the database function is missing.
- Allergen checks are only as complete as the dish data.
