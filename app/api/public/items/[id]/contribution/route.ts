import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { db, contributions, wishlistItems, wishlists } from "@/lib/db";
import {
  endpoint,
  fail,
  requireVisitor,
  session,
  tokenHash,
  contributionSummary,
} from "@/lib/server";
import { isSecureCookie } from "@/lib/auth/utils";

type Context = { params: Promise<{ id: string }> };
function available(r: NextRequest, id: string, editing: boolean) {
  requireVisitor(r);
  const item = db
    .select()
    .from(wishlistItems)
    .where(eq(wishlistItems.id, id))
    .get();
  const list =
    item &&
    db.select().from(wishlists).where(eq(wishlists.id, item.wishlistId)).get();
  if (!item || !list?.isPublic || (editing && item.isArchived))
    return fail(404, "Cadeau introuvable.");
  if (item.giftMode !== "contribution")
    return fail(409, "Ce cadeau ne propose pas de participation.");
  if (session(r)?.id === list.ownerId)
    fail(403, "Vous ne pouvez pas participer à votre propre cadeau.");
  return item;
}
function cents(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number")
    return fail(400, "Montant invalide.");
  const normalized = String(value).trim().replace(",", ".");
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(normalized))
    return fail(
      400,
      "Indiquez un montant positif avec deux décimales maximum.",
    );
  const amount = Math.round(Number(normalized) * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0)
    return fail(400, "Le montant doit être supérieur à zéro.");
  return amount;
}
export async function POST(r: NextRequest, c: Context) {
  const { id } = await c.params;
  let cookieToken: string | undefined;
  const response = await endpoint(async () => {
    // Enforce access before parsing input, then recheck in the transaction.
    available(r, id, true);
    const amountCents = cents((await r.json()).amount);
    const token =
      r.cookies.get(`participation_${id}`)?.value ||
      randomBytes(32).toString("hex");
    const proof = tokenHash(token);
    db.transaction(
      (tx) => {
        const item = available(r, id, true);
        const rows = tx
          .select()
          .from(contributions)
          .where(eq(contributions.itemId, id))
          .all();
        const mine = rows.find((row) => row.tokenHash === proof);
        const othersTotal = rows.reduce(
          (sum, row) => sum + (row.id === mine?.id ? 0 : row.amountCents),
          0,
        );
        if (othersTotal + amountCents > Math.round((item.price || 0) * 100))
          fail(
            409,
            "Ce montant dépasse le reste à financer. Actualisez la liste et choisissez un autre montant.",
          );
        if (mine)
          tx.update(contributions)
            .set({ amountCents })
            .where(eq(contributions.id, mine.id))
            .run();
        else
          tx.insert(contributions)
            .values({ itemId: id, amountCents, tokenHash: proof })
            .run();
      },
      { behavior: "immediate" },
    );
    cookieToken = token;
    return { success: true };
  });
  if (cookieToken)
    response.cookies.set(`participation_${id}`, cookieToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookie(r),
      path: "/",
      maxAge: 365 * 86400,
    });
  return response;
}
export async function DELETE(r: NextRequest, c: Context) {
  const { id } = await c.params;
  const response = await endpoint(() => {
    available(r, id, false);
    const proof = tokenHash(r.cookies.get(`participation_${id}`)?.value || "");
    const result = db
      .delete(contributions)
      .where(
        and(eq(contributions.itemId, id), eq(contributions.tokenHash, proof)),
      )
      .run();
    if (!result.changes)
      fail(
        403,
        "Vous pouvez seulement annuler votre propre participation depuis ce navigateur.",
      );
    return { success: true, ...contributionSummary(id, r) };
  });
  if (response.ok) response.cookies.delete(`participation_${id}`);
  return response;
}
