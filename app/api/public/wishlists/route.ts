import { birthdayUserIds } from "@/lib/birthday";
import { NextRequest } from "next/server";
import { db, wishlists } from "@/lib/db";
import { and, eq, inArray } from "drizzle-orm";
import { endpoint, requireVisitor, publicList } from "@/lib/server";
export async function GET(r: NextRequest) {
  return endpoint(() => {
    requireVisitor(r);
    const selected = birthdayUserIds();
    return {
      success: true,
      birthdayMode: selected.length > 0,
      wishlists: db
        .select()
        .from(wishlists)
        .where(
          and(
            eq(wishlists.isPublic, true),
            selected.length ? inArray(wishlists.ownerId, selected) : undefined,
          ),
        )
        .orderBy(wishlists.sortOrder)
        .all()
        .map(publicList),
    };
  });
}
