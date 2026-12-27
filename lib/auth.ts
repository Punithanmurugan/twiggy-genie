import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { db } from "./db.ts";
import type { Diet, Profile } from "./safety.ts";

export type User = Profile & { id: string; lat: number; lng: number; budget: number };
export const CITIES: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567],
};
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createUser(p: { email?: string; password?: string; address?: string; city: string; diet: Diet; allergens: string[]; budget: number }) {
  const salt = randomBytes(16).toString("hex");
  const hash = p.password ? `${salt}:${scryptSync(p.password, salt, 32).toString("hex")}` : null;
  const [lat, lng] = CITIES[p.city];
  const { rows } = await db.query(
    `insert into users (email,password_hash,address,city,lat,lng,diet,allergens,budget) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [p.email ?? `eval-${randomUUID()}@test.local`, hash, p.address ?? "", p.city, lat, lng, p.diet, p.allergens, p.budget]);
  return rows[0].id as string;
}
export async function issueToken(userId: string) {
  const token = randomBytes(32).toString("hex");
  await db.query(`insert into tokens values ($1,$2,now() + interval '60 days')`, [sha(token), userId]);
  return token;
}
export async function login(email: string, password: string) {
  const { rows } = await db.query(`select id,password_hash from users where email=$1`, [email]);
  const [salt, hash] = String(rows[0]?.password_hash ?? "").split(":");
  if (!hash || !timingSafeEqual(Buffer.from(hash, "hex"), scryptSync(password, salt, 32))) return null;
  return issueToken(rows[0].id);
}
export async function authenticate(req: Request): Promise<User | null> {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const { rows } = await db.query(
    `select u.id,u.diet,u.allergens,u.lat,u.lng,u.budget from tokens t join users u on u.id=t.user_id where token_hash=$1 and expires_at>now()`, [sha(token)]);
  return rows[0] ?? null;
}
