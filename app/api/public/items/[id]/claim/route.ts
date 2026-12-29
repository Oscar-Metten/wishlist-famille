import { NextRequest } from "next/server";
import { db, wishlistItems, wishlists } from "@/lib/db";
import { eq, and, isNull } from "drizzle-orm";
import {
  endpoint,
  requireVisitor,
  session,
  tokenHash,
  text,
  fail,
} from "@/lib/server";
import { randomBytes } from "node:crypto";
import { validEventDate, parisDate } from "@/lib/event-date";
import { birthdayUserIds } from "@/lib/birthday";
import { settings } from "@/lib/db";
import { isSecureCookie } from "@/lib/auth/utils";
export async function POST(
  r: NextRequest,
  c: { params: Promise<{ id: string }> },
) {
  let claim: { id: string; token: string } | undefined;
  const response = await endpoint(async () => {
    requireVisitor(r);
    const item = db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.id, (await c.params).id))
      .get();
    const list =
      item &&
      db
        .select()
        .from(wishlists)
        .where(eq(wishlists.id, item.wishlistId))
        .get();
    if (!item || item.isArchived || !list?.isPublic)
      return fail(404, "Cadeau introuvable.");
    if (item.giftMode === "contribution")
      fail(409, "Ce cadeau est déjà acheté : utilisez la participation.");
    if (session(r)?.id === list.ownerId)
      fail(403, "Vous ne pouvez pas réserver vos propres cadeaux.");
    const body = await r.json(),
      token = randomBytes(32).toString("hex");
    const today = parisDate();
    let eventDate: string | null = null;
    if (list.ownerId && birthdayUserIds().includes(list.ownerId)) {
      const row = db
        .select()
        .from(settings)
        .where(eq(settings.key, "birthdayDates"))
        .get();
      const dates = row
        ? (JSON.parse(row.value) as Record<string, string>)
        : {};
      eventDate = dates[list.ownerId] || null;
      // A stale or missing date cannot expose the reservation.
      if (eventDate && (!validEventDate(eventDate) || eventDate < today))
        eventDate = null;
    } else {
      const year = Number(today.slice(0, 4));
      eventDate = `${today <= `${year}-12-25` ? year : year + 1}-12-25`;
    }
    const updated = db
      .update(wishlistItems)
      .set({
        claimedByName: text(body.name, 80) || "Un proche",
        claimedByNote: text(body.note, 500) || null,
        claimedByToken: tokenHash(token),
        claimedAt: new Date(),
        claimEventDate: eventDate,
      })
      .where(
        and(
          eq(wishlistItems.id, item.id),
          eq(wishlistItems.giftMode, "gift"),
          eq(wishlistItems.isArchived, false),
          isNull(wishlistItems.claimedByToken),
        ),
      )
      .run();
    if (!updated.changes)
      fail(409, "Ce cadeau vient d’être réservé par quelqu’un d’autre.");
    claim = { id: item.id, token };
    return {
      success: true,
      message: "Cadeau réservé. Vous pourrez annuler depuis ce navigateur.",
    };
  });
  if (claim)
    response.cookies.set(`claim_${claim.id}`, claim.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookie(r),
      path: "/",
      maxAge: 365 * 86400,
    });
  return response;
}
