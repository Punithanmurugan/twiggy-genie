import { z } from "zod";
import { createUser, issueToken, login } from "../../../../lib/auth.ts";
import { profile } from "../../../../lib/profile.ts";

const creds = z.object({ email: z.string().email(), password: z.string().min(8) });

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const body = await req.json().catch(() => null);
  if (action === "signup") {
    const p = profile.merge(creds).extend({ address: z.string().min(3) }).safeParse(body);
    if (!p.success) return Response.json({ error: p.error.issues }, { status: 400 });
    try { return Response.json({ token: await issueToken(await createUser(p.data)) }); }
    catch { return Response.json({ error: "Email already registered" }, { status: 409 }); }
  }
  const c = creds.safeParse(body);
  const token = action === "login" && c.success ? await login(c.data.email, c.data.password) : null;
  return token ? Response.json({ token }) : Response.json({ error: "Invalid login" }, { status: 401 });
}
