import { NextRequest } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, wishlistItems, wishlists, users } from "@/lib/db";
import { endpoint, requireAdmin, fail } from "@/lib/server";
import { archiveUnlockDate, parisDate } from "@/lib/event-date";

function eligible() {
  const today = parisDate();
  return db
    .select({
      id: wishlistItems.id,
      name: wishlistItems.name,
      list: wishlists.name,
      owner: users.displayName,
      date: wishlistItems.claimEventDate,
    })
    .from(wishlistItems)
    .innerJoin(wishlists, eq(wishlistItems.wishlistId, wishlists.id))
    .leftJoin(users, eq(wishlists.ownerId, users.id))
    .where(
      and(
        eq(wishlists.isPublic, true),
        eq(wishlistItems.isArchived, false),
        isNotNull(wishlistItems.claimedByToken),
      ),
    )
    .all()
    .filter((i) => i.date && archiveUnlockDate(i.date) <= today);
}
export async function GET(r: NextRequest) {
  return endpoint(() => {
    requireAdmin(r);
    return { items: eligible() };
  });
}
export async function POST(r: NextRequest) {
  return endpoint(async () => {
    requireAdmin(r);
    const { ids } = await r.json();
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some((id) => typeof id !== "string")
    )
      fail(400, "Sélection invalide.");
    const unique = [...new Set<string>(ids)];
    db.transaction(
      (tx) => {
        const allowed = new Set(eligible().map((i) => i.id));
        if (unique.some((id) => !allowed.has(id)))
          fail(409, "Un cadeau n’est plus disponible pour l’archivage.");
        for (const id of unique)
          tx.update(wishlistItems)
            .set({ isArchived: true, isPurchased: true, updatedAt: new Date() })
            .where(eq(wishlistItems.id, id))
            .run();
      },
      { behavior: "immediate" },
    );
    return { success: true };
  });
}
