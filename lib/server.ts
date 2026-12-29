import { NextRequest, NextResponse } from "next/server";
import {
  db,
  wishlists,
  wishlistItems,
  settings,
  users,
  contributions,
  type WishlistItem,
} from "./db";
import { eq } from "drizzle-orm";
import {
  verifyAccessToken,
  verifySiteAccess,
  type TokenPayload,
} from "./auth/utils";
import { createHash } from "node:crypto";
import { itemImageUrls, MAX_ITEM_PHOTOS } from "./item-images";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};
export async function endpoint(fn: () => unknown | Promise<unknown>) {
  try {
    return NextResponse.json(await fn(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof HttpError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    if (error instanceof SyntaxError)
      return NextResponse.json(
        { error: "Données invalides." },
        { status: 400 },
      );
    console.error(error);
    return NextResponse.json(
      { error: "Une erreur est survenue." },
      { status: 500 },
    );
  }
}
export function session(request: NextRequest) {
  const token = request.cookies.get("access_token")?.value;
  return token ? verifyAccessToken(token) : null;
}
export function requireUser(request: NextRequest) {
  return session(request) || fail(401, "Connectez-vous pour continuer.");
}
export function requireAdmin(request: NextRequest) {
  const u = requireUser(request);
  if (u.role !== "admin") fail(403, "Action réservée à l’administrateur.");
  return u;
}
export function ownList(user: TokenPayload, id: string) {
  const list = db.select().from(wishlists).where(eq(wishlists.id, id)).get();
  if (!list || list.ownerId !== user.id) return fail(404, "Liste introuvable.");
  return list;
}
export function ownItem(user: TokenPayload, id: string) {
  const item = db
    .select()
    .from(wishlistItems)
    .where(eq(wishlistItems.id, id))
    .get();
  if (!item) return fail(404, "Cadeau introuvable.");
  ownList(user, item.wishlistId);
  return item;
}
export function visitorAllowed(request: NextRequest) {
  if (session(request)) return true;
  const all = db.select().from(settings).all();
  const enabled =
    all.find((s) => s.key === "passwordLockEnabled")?.value === "true";
  const hash = all.find((s) => s.key === "passwordLockHash")?.value || "";
  return (
    !enabled ||
    verifySiteAccess(request.cookies.get("site_unlocked")?.value || "", hash)
  );
}
export function requireVisitor(request: NextRequest) {
  if (!visitorAllowed(request))
    fail(403, "Saisissez le mot de passe familial.");
}
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export function safeItem(
  item: WishlistItem,
  request: NextRequest,
  hideClaims = false,
) {
  const { claimedByToken, claimEventDate, ...safe } = item;
  return {
    ...safe,
    imageUrls: itemImageUrls(item),
    imageUrl: itemImageUrls(item)[0] || null,
    ...(item.giftMode === "contribution"
      ? contributionSummary(item.id, request)
      : {}),
    claimedAt: hideClaims ? null : safe.claimedAt,
    claimedByName: hideClaims ? null : safe.claimedByName,
    claimedByNote: hideClaims ? null : safe.claimedByNote,
    isPurchased: hideClaims ? false : safe.isPurchased,
    canCancel:
      !hideClaims &&
      !!claimedByToken &&
      tokenHash(request.cookies.get(`claim_${item.id}`)?.value || "") ===
        claimedByToken,
  };
}
export function text(value: unknown, max = 3000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function validImage(value: unknown) {
  const s = text(value, 2000);
  if (!s) return null;
  if (/^\/uploads\/[a-zA-Z0-9_/-]+\.webp$/.test(s)) return s;
  try {
    const url = new URL(s);
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return s;
  } catch {}
  return fail(400, "Adresse d’image invalide.");
}
export function publicList(list: typeof wishlists.$inferSelect) {
  const owner = list.ownerId
    ? db
        .select({ username: users.username, displayName: users.displayName })
        .from(users)
        .where(eq(users.id, list.ownerId))
        .get()
    : null;
  const { ownerId: _, ...safe } = list;
  return {
    ...safe,
    ownerUsername: owner?.username || null,
    ownerDisplayName: owner?.displayName || null,
  };
}
export function contributionSummary(itemId: string, request: NextRequest) {
  const rows = db
    .select()
    .from(contributions)
    .where(eq(contributions.itemId, itemId))
    .all();
  const proof = tokenHash(
    request.cookies.get(`participation_${itemId}`)?.value || "",
  );
  return {
    contributionTotalCents: rows.reduce((sum, row) => sum + row.amountCents, 0),
    contributionCount: rows.length,
    myContributionCents:
      rows.find((row) => row.tokenHash === proof)?.amountCents || 0,
  };
}
export function itemData(body: Record<string, unknown>) {
  const name = text(body.name, 200);
  if (!name) fail(400, "Le nom du cadeau est obligatoire.");
  const price =
    body.price === null || body.price === undefined || body.price === ""
      ? null
      : Number(body.price);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1e8))
    fail(400, "Prix invalide.");
  if (
    body.giftMode != null &&
    body.giftMode !== "gift" &&
    body.giftMode !== "contribution"
  )
    fail(400, "Type de cadeau invalide.");
  const giftMode = body.giftMode === "contribution" ? "contribution" : "gift";
  if (
    giftMode === "contribution" &&
    (price === null ||
      price <= 0 ||
      Math.abs(price * 100 - Math.round(price * 100)) > 0.000001)
  )
    fail(
      400,
      "Indiquez le coût du cadeau déjà acheté, avec deux décimales maximum.",
    );
  const paymentUrl = text(body.paymentUrl, 2000);
  if (paymentUrl) {
    try {
      const url = new URL(paymentUrl);
      if (url.protocol !== "https:" || url.username || url.password)
        return fail(
          400,
          "Le lien de paiement doit être une adresse HTTPS sans identifiants.",
        );
    } catch {
      return fail(400, "Lien de paiement invalide.");
    }
  }
  const paymentDate = text(body.paymentDate, 10);
  if (
    paymentDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate) ||
      !Number.isFinite(Date.parse(paymentDate)) ||
      new Date(paymentDate).toISOString().slice(0, 10) !== paymentDate)
  )
    fail(400, "Date de remboursement invalide.");
  const currency = text(body.currency || "EUR", 3).toUpperCase();
  if (!["EUR", "USD", "GBP", "CHF", "CAD"].includes(currency))
    fail(400, "Devise invalide.");
  if (
    body.purchaseUrls &&
    (!Array.isArray(body.purchaseUrls) || body.purchaseUrls.length > 20)
  )
    fail(400, "Trop de liens.");
  const purchaseUrls = (
    (body.purchaseUrls as { label: unknown; url: unknown }[]) || []
  ).map((link) => {
    try {
      const url = new URL(text(link.url, 2000));
      if (
        ["https:", "http:"].includes(url.protocol) &&
        !url.username &&
        !url.password
      )
        return { label: text(link.label, 100) || url.hostname, url: url.href };
    } catch {}
    return fail(400, "Un lien de boutique est invalide.");
  });
  let imageUrls: string[];
  if (body.imageUrls === undefined) {
    const primary = validImage(body.imageUrl);
    imageUrls = primary ? [primary] : [];
  } else {
    if (
      !Array.isArray(body.imageUrls) ||
      body.imageUrls.length > MAX_ITEM_PHOTOS
    )
      return fail(
        400,
        `Choisissez au maximum ${MAX_ITEM_PHOTOS} photos par cadeau.`,
      );
    const validated = body.imageUrls
      .map((value: unknown) => {
        if (typeof value !== "string")
          return fail(400, "Adresse d’image invalide.");
        return validImage(value);
      })
      .filter((value): value is string => !!value);
    imageUrls = [...new Set(validated)];
  }
  return {
    name,
    description: text(body.description) || null,
    price,
    currency,
    imageUrl: imageUrls[0] || null,
    imageUrls,
    purchaseUrls,
    quantity: 1,
    giftMode,
    paymentUrl: giftMode === "contribution" ? paymentUrl || null : null,
    paymentDate: giftMode === "contribution" ? paymentDate || null : null,
  };
}
export function listData(body: Record<string, unknown>) {
  const name = text(body.name, 100),
    slug = text(body.slug, 80);
  if (
    !name ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    ["admin", "api", "uploads", "lock"].includes(slug)
  )
    fail(
      400,
      "Nom ou adresse de liste invalide. Utilisez des lettres minuscules, chiffres et tirets.",
    );
  return {
    name,
    slug,
    description: text(body.description) || null,
    preferences: text(body.preferences, 20000) || null,
    imageUrl: validImage(body.imageUrl),
    isPublic: body.isPublic === true,
  };
}
