import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readAppSetting, writeAppSetting } from "./queries";
import { localDevFallbackEnabled } from "./workspace";

const SETTING_KEY = "reminders_run_secret";

export async function remindersRunSecret(): Promise<string | null> {
  const fromEnv = process.env.CLIENTCHASE_REMINDERS_SECRET?.trim() ?? "";
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production" || !localDevFallbackEnabled()) return null;
  const existing = await readAppSetting(SETTING_KEY);
  if (existing) return existing;
  const generated = randomBytes(32).toString("base64url");
  await writeAppSetting(SETTING_KEY, generated);
  return (await readAppSetting(SETTING_KEY)) ?? generated;
}

export function bearerMatches(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const provided = header.slice("Bearer ".length).trim();
  if (!provided) return false;
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(secret).digest();
  return timingSafeEqual(left, right);
}
