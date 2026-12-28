import { eq } from "drizzle-orm";
import { db, settings, users } from "./db";
import { fail } from "./server";

// No selection means the usual family homepage. Only admins receive these IDs.
export function birthdayUserIds(): string[] {
  const row = db
    .select()
    .from(settings)
    .where(eq(settings.key, "birthdayUserIds"))
    .get();
  return row ? JSON.parse(row.value) : [];
}

export function validateBirthdaySelection(value: unknown): string[] {
  if (!Array.isArray(value)) return fail(400, "Sélection invalide.");
  const accounts = new Set(
    db
      .select({ id: users.id })
      .from(users)
      .all()
      .map((u) => u.id),
  );
  if (value.some((id) => typeof id !== "string" || !accounts.has(id)))
    return fail(400, "Sélectionnez uniquement des comptes existants.");
  return [...new Set<string>(value)];
}
