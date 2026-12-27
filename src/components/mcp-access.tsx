import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createMcpToken } from "@/lib/twiggy.functions";

/** Lets the person connect their own AI app to Twiggy over MCP. */
export function McpAccess() {
  const create = useServerFn(createMcpToken);
  const token = useMutation({ mutationFn: () => create() });
  return (
    <div className="surface mb-6 space-y-3 p-6 text-sm">
      <h2 className="font-semibold text-foreground">Connect an AI app (MCP)</h2>
      <p className="text-muted-foreground">
        Server address: <code className="break-all">{window.location.origin}/mcp</code>. Send the
        token as an <code>Authorization: Bearer</code> header. Anyone holding it can order as you,
        so keep it private. It lasts 7 days.
      </p>
      <button onClick={() => token.mutate()} disabled={token.isPending} className="btn-secondary">
        Create token
      </button>
      {token.data?.ok && (
        <textarea
          readOnly
          aria-label="MCP token"
          className="input-field h-24 font-mono text-xs"
          value={token.data.data.token}
          onFocus={(e) => e.target.select()}
        />
      )}
      {(token.isError || (token.data && !token.data.ok)) && (
        <p className="text-destructive">Could not create a token.</p>
      )}
    </div>
  );
}
