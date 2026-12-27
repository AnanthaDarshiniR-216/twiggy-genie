# Twiggy Genie

Food ordering by chat. Ordering uses a dataset catalogue and is **simulated**: no real
restaurant receives an order.

Stack: React 19, TanStack Start, Lovable Cloud (Supabase), Lovable AI Gateway.
Built with [Lovable](https://lovable.dev/projects/ccb14059-fb3b-49f2-be73-11b6e3fc3926).

Created by **DarshiniRagu**.

**Live app:** https://twiggy-genie-order-orbit.lovable.app · Design notes: [ARCHITECTURE.md](ARCHITECTURE.md)

## Test logins

This is a demo account made for reviewers. You can also register your own.

| Email | Password |
| --- | --- |
| darshiniragu216+review@gmail.com | MangoLantern#4827 |

## Feature status

"Tested" means automated tests with a stand-in database and a scripted AI, not the live services.

| Feature | Status |
| --- | --- |
| Register, login, profile, restaurants, menus, cart, orders | Built |
| Diet, allergen, budget and confirmation rules | Built and tested |
| Genie chat with preview card and Confirm button | Built; server rules tested |
| MCP server with the 8 ordering tools | Built; tested with a real MCP client locally, not on the live site |
| Browser and typed location, nearby restaurants (Google Maps) | Built, no automated test |
| Usage limits | Tested in memory; durable limits need `docs/sql/phase-1.sql` |
| Dataset import script | Not built |
| AI behaviour evaluations | Not built |

## AI usage log

| Tool | Used for |
| --- | --- |
| Lovable | Rebuilt the app on React and Lovable Cloud from an earlier version, and loaded the dataset |
| Claude | Code audit; ordering safety fixes; usage limits; MCP server; nearby search in chat; location, nearby and branding screens; tests; documentation |
| Lovable AI Gateway | The model behind the Genie chat at run time |

## Features

- Genie chat: search, menus, cart changes, preview, confirm and track.
- Location by browser or any typed town; real nearby restaurants from Google Maps.
- MCP server at `/mcp` (Streamable HTTP).

Google Maps places are for discovery only. Ordering uses the demo catalogue.

## Connect an MCP client

Create a token on the Profile page, then point your client at `https://<your-site>/mcp`
with the header `Authorization: Bearer <token>`. Tokens last 7 days; changing
`MCP_TOKEN_SECRET` cancels all of them. Over-budget orders must be approved on the website.
Keep your AI app's tool approval on: it is what confirms an order there.

## Known gaps

- The 120-restaurant dataset lives only in the cloud database; no import script is included.
- No automated end-to-end test against the live database, AI model or Google Maps.
- AI behaviour has no automated evaluations.

## Run locally

Needs Node 22.12+ and [Bun](https://bun.sh).

```sh
bun install
# Put the three secrets listed in .env.example into a new file, .env.local
bun --env-file=.env.local run dev
```

Without those secrets the pages load, but data, chat and maps do not work.

## Checks

```sh
bun run test       # rules, ordering, chat safety and limits (no network needed)
npx tsc --noEmit
bun run build
bun run lint
```

`bun run lint` reports no errors (7 fast-refresh warnings).

## Secrets

`.env` is committed on purpose and holds public values only; a test enforces this.
Do not gitignore it, or Lovable builds lose those values. Real secrets belong in
Lovable's Cloud > Secrets, or `.env.local` on your machine.

## Ordering safety

- Placing needs a preview's confirmation ID (single use, 10 minutes, same cart).
- In chat, the server also needs your own reply, such as "confirm order", directly after the preview.
- Over budget or above ₹2,000 needs a separate approval.
- Availability, price, diet and allergens are checked against the current menu.
- AI chat and map calls are limited per person and overall (`src/lib/twiggy/limits.server.ts`).

## Database

Schema changes are made through Lovable (see `AGENTS.md`). Pending: `docs/PHASE-1.md`.
