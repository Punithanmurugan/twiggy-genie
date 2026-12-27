import { z } from "zod";
import { authenticate } from "../../../../lib/auth.ts";
import { tools } from "../../../../lib/tools.ts";

export async function POST(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const user = await authenticate(req);
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { name } = await params;
  if (!Object.hasOwn(tools, name)) return Response.json({ error: "Not found" }, { status: 404 });
  const t = tools[name as keyof typeof tools];
  try {
    return Response.json(await t.run(user, z.object(t.input).parse(await req.json().catch(() => ({})))));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
