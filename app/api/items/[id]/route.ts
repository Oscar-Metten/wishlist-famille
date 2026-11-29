import { NextRequest } from "next/server";
import { db, wishlistItems, contributions } from "@/lib/db";
import { eq } from "drizzle-orm";
import { itemImageUrls } from "@/lib/item-images";
import {
  endpoint,
  requireUser,
  ownItem,
  itemData,
  safeItem,
  fail,
} from "@/lib/server";
type Context = { params: Promise<{ id: string }> };
export async function GET(r: NextRequest, c: Context) {
  return endpoint(async () => ({
    success: true,
    item: safeItem(ownItem(requireUser(r), (await c.params).id), r, true),
  }));
}
export async function PATCH(r: NextRequest, c: Context) {
  return endpoint(async () => {
    const user = requireUser(r);
    const { id } = await c.params;
    ownItem(user, id);
    const body = await r.json();
    const updated = db.transaction(
      (tx) => {
        const item = ownItem(user, id);
        const data = itemData({
          ...item,
          imageUrls: itemImageUrls(item),
          ...body,
          ...(body.imageUrls === undefined && body.imageUrl !== undefined
            ? { imageUrls: undefined }
            : {}),
        });
        const rows = tx
          .select()
          .from(contributions)
          .where(eq(contributions.itemId, item.id))
          .all();
        if (
          rows.length &&
          (data.giftMode !== item.giftMode || data.currency !== item.currency)
        )
          fail(
            409,
            "Des participations existent : conservez le type de cadeau et la devise.",
          );
        const total = rows.reduce((sum, row) => sum + row.amountCents, 0);
        if (rows.length && Math.round((data.price || 0) * 100) < total)
          fail(
            409,
            "Le coût ne peut pas être inférieur aux participations déjà déclarées.",
          );
        if (data.giftMode !== item.giftMode && item.claimedByToken)
          fail(
            409,
            "Ce cadeau est déjà réservé. Son type ne peut plus être modifié.",
          );
        return tx
          .update(wishlistItems)
          .set({
            ...data,
            isArchived:
              body.isArchived === undefined
                ? item.isArchived
                : body.isArchived === true,
            updatedAt: new Date(),
          })
          .where(eq(wishlistItems.id, item.id))
          .returning()
          .get();
      },
      { behavior: "immediate" },
    );
    return { success: true, item: safeItem(updated!, r, true) };
  });
}
export async function DELETE(r: NextRequest, c: Context) {
  return endpoint(async () => {
    const item = ownItem(requireUser(r), (await c.params).id);
    db.delete(wishlistItems).where(eq(wishlistItems.id, item.id)).run();
    return { success: true };
  });
}
