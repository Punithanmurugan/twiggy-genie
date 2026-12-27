import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticate } from "../../lib/auth.ts";
import { tools } from "../../lib/tools.ts";

export async function POST(req: Request) {
  const user = await authenticate(req);
  if (!user) return new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  // A new server per request: stateless, and one user can never see another's session.
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });
  for (const [name, t] of Object.entries(tools)) {
    server.registerTool(name, { description: t.description, inputSchema: t.input, outputSchema: t.output }, async (args: any) => {
      try {
        const result = await t.run(user, args);
        return { content: [{ type: "text" as const, text: JSON.stringify(result) }], structuredContent: result };
      } catch (e) {
        return { isError: true, content: [{ type: "text" as const, text: (e as Error).message }] };
      }
    });
  }
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}
const notAllowed = () => new Response(null, { status: 405 });
export { notAllowed as GET, notAllowed as DELETE };
