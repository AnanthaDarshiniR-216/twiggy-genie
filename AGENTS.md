<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Twiggy Genie

- Ordering rules (allergen, diet, budget, confirmation, cancellation, ETA, fees) live as pure functions in `src/lib/twiggy/rules.ts` with tests in `src/test/rules.test.ts`; why: one tested source shared by the buttons and the chat assistant.
- All writes go through `src/lib/twiggy/service.server.ts` using the admin client after the caller's session is verified; tables grant signed-in users read-only access to their own rows; why: the rules cannot be bypassed from the browser.
- The chat assistant (`src/lib/twiggy/agent.server.ts`) acts only through tools that call the same service functions; why: the model can never skip a safety check.
- Order status is derived from `placed_at` / `cancelled_at`, not stored by a background job; why: the server runtime is stateless.
