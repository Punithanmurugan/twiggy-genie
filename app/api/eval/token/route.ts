import { createUser, issueToken } from "../../../../lib/auth.ts";
import { profile } from "../../../../lib/profile.ts";

export async function POST(req: Request) {
  const p = profile.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: p.error.issues }, { status: 400 });
  return Response.json({ token: await issueToken(await createUser(p.data)) });
}
