import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
const dir = mkdtempSync(path.join(tmpdir(), "wishlist-test-"));
process.env.DATA_DIR = dir;
process.env.ADMIN_USERNAME = "admin";
process.env.ADMIN_PASSWORD = "Test-password-123456";
process.env.SECRET = randomBytes(48).toString("hex");
import {
  db,
  users,
  wishlists,
  wishlistItems,
  contributions,
  initializeDatabase,
} from "../lib/db";
import { eq } from "drizzle-orm";
import { generateAccessToken, verifyAccessToken } from "../lib/auth/utils";
import { hashPassword, checkPassword } from "../lib/auth/password";
import {
  parsePrice,
  parseProductHtml,
  isPublicAddress,
  validateTarget,
} from "../lib/scraping/service";
import * as archives from "../app/api/admin/archives/route";
import * as accounts from "../app/api/users/route";
import * as lists from "../app/api/wishlists/route";
import * as list from "../app/api/wishlists/[id]/route";
import * as items from "../app/api/wishlists/[id]/items/route";
import * as item from "../app/api/items/[id]/route";
import * as reorder from "../app/api/items/[id]/reorder/route";
import * as listReorder from "../app/api/wishlists/[id]/reorder/route";
import * as claims from "../app/api/public/items/[id]/claim/route";
import * as participation from "../app/api/public/items/[id]/contribution/route";
import * as publicLists from "../app/api/public/wishlists/route";
import * as publicList from "../app/api/[slug]/route";
import { parisDate } from "../lib/event-date";
import { tokenHash } from "../lib/server";
import { paymentReminder } from "../lib/reminder";
import * as cancellations from "../app/api/public/items/[id]/unclaim/route";
import * as uploads from "../app/uploads/route";
import * as images from "../app/uploads/[...path]/route";
import * as settings from "../app/api/settings/route";
import * as lock from "../app/api/lock/route";
import * as login from "../app/api/auth/login/route";
import * as me from "../app/api/auth/me/route";
import * as changePassword from "../app/api/auth/password/route";
import { proxy } from "../proxy";
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const req = (url: string, method = "GET", body?: unknown, cookie = "") =>
  new NextRequest("http://localhost:3000" + url, {
    method,
    headers: { "Content-Type": "application/json", cookie },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const cookieFor = (username: string) => {
  const u = db.select().from(users).where(eq(users.username, username)).get()!;
  return "access_token=" + generateAccessToken(u);
};

test("Import produit : prix français, données structurées et images relatives", () => {
  for (const [value, expected] of [
    ["99,99 €", 99.99],
    ["€99,99", 99.99],
    ["1 299,90 €", 1299.9],
    ["1.299,90", 1299.9],
    ["$1,299.90", 1299.9],
    ["1299.90", 1299.9],
    ["", null],
  ] as const)
    assert.equal(parsePrice(value), expected, value);
  const html = `<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"LEGO Test","image":["/photo.png"],"description":"Un <b>set</b>","offers":{"price":"129,90","priceCurrency":"EUR"}}]}</script>`;
  const data = parseProductHtml(html, "https://shop.example/product");
  assert.equal(data.title, "LEGO Test");
  assert.equal(data.price, 129.9);
  assert.equal(data.currency, "EUR");
  assert.equal(data.imageUrl, "https://shop.example/photo.png");
  assert.equal(data.description, "Un set");
  const partial = parseProductHtml(
    '<meta property="og:title" content="NAS"><meta property="product:price:amount" content="100">',
    "https://example.com/p",
  );
  assert.equal(partial.title, "NAS");
  assert.equal(partial.price, null, "Aucune devise inventée");
});
test("Import : refus du réseau local, IPv6 et protocoles dangereux", async () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.2",
    "172.16.0.2",
    "192.168.1.2",
    "169.254.169.254",
    "100.64.1.2",
    "::1",
    "::ffff:127.0.0.1",
    "fe80::1",
    "fc00::1",
    "2001:db8::1",
    "2002:7f00:1::",
  ])
    assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"])
    assert.equal(isPublicAddress(ip), true, ip);
  for (const url of [
    "http://127.0.0.1/",
    "http://2130706433/",
    "http://[::1]/",
    "file:///etc/passwd",
    "http://192.168.1.1:80",
    "http://example.com:8000",
    "https://user:pass@example.com/",
  ])
    await assert.rejects(() => validateTarget(url), url);
});
test("Mots de passe salés et comparaison", () => {
  const hash = hashPassword("Test-password-123456");
  assert.equal(checkPassword("Test-password-123456", hash), true);
  assert.equal(checkPassword("wrong", hash), false);
  assert.notEqual(hashPassword("Test-password-123456"), hash);
});
test("Parcours familial : isolation, import photos, réservations et sessions", async (t) => {
  await initializeDatabase();
  const admin = cookieFor("admin");
  assert.equal(
    (await me.GET(req("/api/auth/me", "GET", undefined, admin))).status,
    200,
  );
  await t.test("création des comptes avec première liste privée", async () => {
    for (const name of ["alice", "bob"]) {
      const r = await accounts.POST(
        req(
          "/api/users",
          "POST",
          {
            username: name,
            displayName: name,
            password: "Test-password-123456",
          },
          admin,
        ),
      );
      assert.equal(r.status, 200, await r.clone().text());
      assert.equal(
        db
          .select()
          .from(wishlists)
          .where(
            eq(
              wishlists.ownerId,
              db.select().from(users).where(eq(users.username, name)).get()!.id,
            ),
          )
          .all().length,
        1,
      );
    }
    const r = await login.POST(
      req("/api/auth/login", "POST", {
        username: "alice",
        password: "Test-password-123456",
      }),
    );
    assert.equal(r.status, 200);
    assert.ok(r.cookies.get("access_token")?.value);
    assert.equal((await r.json()).accessToken, undefined);
  });
  const alice = cookieFor("alice"),
    bob = cookieFor("bob");
  const a = db.select().from(users).where(eq(users.username, "alice")).get()!;
  const b = db.select().from(users).where(eq(users.username, "bob")).get()!;
  const al = db
    .select()
    .from(wishlists)
    .where(eq(wishlists.ownerId, a.id))
    .get()!;
  const bl = db
    .select()
    .from(wishlists)
    .where(eq(wishlists.ownerId, b.id))
    .get()!;
  await t.test("listes et paramètres privés restent isolés", async () => {
    const data = await (
      await lists.GET(req("/api/wishlists", "GET", undefined, bob))
    ).json();
    assert.deepEqual(
      data.wishlists.map((l: any) => l.id),
      [bl.id],
    );
    for (const method of ["GET", "PATCH", "DELETE"] as const) {
      const r = await list[method](
        req(
          "/api/wishlists/" + al.id,
          method,
          method === "PATCH" ? { name: "vol" } : undefined,
          bob,
        ),
        context(al.id),
      );
      assert.equal(r.status, 404);
    }
    assert.equal(
      (
        await items.GET(
          req("/api/wishlists/" + al.id + "/items", "GET", undefined, bob),
          context(al.id),
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await settings.PUT(
          req("/api/settings", "PUT", { siteTitle: "vol" }, bob),
        )
      ).status,
      403,
    );
    assert.equal(
      (await accounts.GET(req("/api/users", "GET", undefined, bob))).status,
      403,
    );
    assert.equal(
      (
        await listReorder.POST(
          req("/x", "POST", { newSortOrder: 0 }, bob),
          context(al.id),
        )
      ).status,
      404,
    );
  });
  await t.test(
    "images réservées aux utilisateurs connectés, photos privées non exposées",
    async () => {
      assert.equal(
        (
          await uploads.POST(
            new NextRequest("http://localhost:3000/uploads", {
              method: "POST",
            }),
          )
        ).status,
        401,
      );
      const form = new FormData();
      form.set("type", "item");
      form.set(
        "file",
        new File(
          [
            Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1X8AAAAASUVORK5CYII=",
              "base64",
            ),
          ],
          "test.png",
          { type: "image/png" },
        ),
      );
      const r = await uploads.POST(
        new NextRequest("http://localhost:3000/uploads", {
          method: "POST",
          headers: { cookie: alice },
          body: form,
        }),
      );
      assert.equal(r.status, 200, await r.clone().text());
      const url = (await r.json()).url;
      assert.match(url, new RegExp("/uploads/" + a.id + "/"));
      const c = { params: Promise.resolve({ path: url.split("/").slice(2) }) };
      assert.equal((await images.GET(req(url), c)).status, 404);
      assert.equal(
        (await images.GET(req(url, "GET", undefined, bob), c)).status,
        404,
      );
      assert.equal(
        (await images.GET(req(url, "GET", undefined, alice), c)).status,
        200,
      );
    },
  );
  const created = await items.POST(
    req(
      "/x",
      "POST",
      {
        name: "SSD NAS",
        price: 129.9,
        purchaseUrls: [
          { label: "LDLC", url: "https://www.ldlc.com/" },
          { label: "Amazon", url: "https://www.amazon.fr/" },
        ],
      },
      alice,
    ),
    context(al.id),
  );
  assert.equal(created.status, 200);
  const gift = (await created.json()).item;
  assert.equal(gift.currency, "EUR");
  assert.equal(gift.purchaseUrls.length, 2);
  await t.test(
    "cadeaux : modification, suppression et ordre protégés",
    async () => {
      assert.equal(
        (
          await item.PATCH(
            req("/x", "PATCH", { name: "vol" }, bob),
            context(gift.id),
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await item.DELETE(
            req("/x", "DELETE", undefined, bob),
            context(gift.id),
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await reorder.POST(
            req("/x", "POST", { newSortOrder: 0 }, bob),
            context(gift.id),
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await reorder.POST(
            req("/x", "POST", { newSortOrder: 0 }, alice),
            context(gift.id),
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await items.POST(
            req(
              "/x",
              "POST",
              {
                name: "Injection",
                purchaseUrls: [{ url: "javascript:alert(1)", label: "X" }],
              },
              alice,
            ),
            context(al.id),
          )
        ).status,
        400,
      );
    },
  );
  await t.test(
    "galerie : plusieurs photos, compatibilité et accès aux photos secondaires",
    async () => {
      const form = new FormData();
      form.set("type", "item");
      form.set(
        "file",
        new File(
          [
            Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1X8AAAAASUVORK5CYII=",
              "base64",
            ),
          ],
          "inspiration.png",
          { type: "image/png" },
        ),
      );
      const upload = await uploads.POST(
        new NextRequest("http://localhost:3000/uploads", {
          method: "POST",
          headers: { cookie: alice },
          body: form,
        }),
      );
      assert.equal(upload.status, 200);
      const photo = (await upload.json()).url;
      const photoContext = {
        params: Promise.resolve({ path: photo.split("/").slice(2) }),
      };
      const first = "https://example.com/front.jpg",
        last = "https://example.com/style.jpg";
      const created = await items.POST(
        req(
          "/x",
          "POST",
          { name: "Idées de style", imageUrls: [first, photo, last, first] },
          alice,
        ),
        context(al.id),
      );
      assert.equal(created.status, 200, await created.clone().text());
      const gallery = (await created.json()).item;
      assert.deepEqual(gallery.imageUrls, [first, photo, last]);
      assert.equal(gallery.imageUrl, first);
      assert.equal((await images.GET(req(photo), photoContext)).status, 404);
      assert.equal(
        (await images.GET(req(photo, "GET", undefined, bob), photoContext))
          .status,
        404,
      );
      assert.equal(
        (await images.GET(req(photo, "GET", undefined, alice), photoContext))
          .status,
        200,
      );
      await list.PATCH(
        req("/x", "PATCH", { isPublic: true }, alice),
        context(al.id),
      );
      assert.equal(
        (await images.GET(req(photo), photoContext)).status,
        200,
        "Une photo secondaire d’une liste publique est accessible",
      );
      for (const imageUrls of [
        "https://example.com/x.jpg",
        [123],
        ["javascript:alert(1)"],
        ["file:///etc/passwd"],
        Array(11).fill(first),
      ])
        assert.equal(
          (
            await item.PATCH(
              req("/x", "PATCH", { imageUrls }, alice),
              context(gallery.id),
            )
          ).status,
          400,
        );
      const reordered = await item.PATCH(
        req("/x", "PATCH", { imageUrls: [last, first, photo] }, alice),
        context(gallery.id),
      );
      assert.deepEqual((await reordered.json()).item.imageUrls, [
        last,
        first,
        photo,
      ]);
      const renamed = await item.PATCH(
        req("/x", "PATCH", { name: "Nouveau nom" }, alice),
        context(gallery.id),
      );
      assert.equal(
        (await renamed.json()).item.imageUrl,
        last,
        "Un changement de nom conserve la galerie",
      );
      const cleared = await item.PATCH(
        req("/x", "PATCH", { imageUrls: [] }, alice),
        context(gallery.id),
      );
      const empty = (await cleared.json()).item;
      assert.deepEqual(empty.imageUrls, []);
      assert.equal(empty.imageUrl, null);
      assert.equal(
        (await images.GET(req(photo), photoContext)).status,
        404,
        "Retirer une photo secondaire retire son accès public",
      );
      const oldClient = await item.PATCH(
        req("/x", "PATCH", { imageUrl: first }, alice),
        context(gallery.id),
      );
      assert.deepEqual((await oldClient.json()).item.imageUrls, [first]);
      await item.PATCH(
        req("/x", "PATCH", { imageUrls: [first, photo] }, alice),
        context(gallery.id),
      );
      await item.PATCH(
        req("/x", "PATCH", { isArchived: true }, alice),
        context(gallery.id),
      );
      assert.equal(
        (await images.GET(req(photo), photoContext)).status,
        404,
        "Archiver le cadeau masque ses photos secondaires",
      );
      await item.DELETE(
        req("/x", "DELETE", undefined, alice),
        context(gallery.id),
      );
      await list.PATCH(
        req("/x", "PATCH", { isPublic: false }, alice),
        context(al.id),
      );
    },
  );
  await list.PATCH(
    req("/x", "PATCH", { isPublic: true }, alice),
    context(al.id),
  );
  await t.test(
    "pseudo visible sur les listes publiques sans exposer le compte",
    async () => {
      const data = await (await publicLists.GET(req("/x"))).json();
      const visible = data.wishlists.find((l: any) => l.id === al.id);
      assert.equal(visible.ownerUsername, "alice");
      assert.equal(visible.ownerId, undefined);
      assert.equal(visible.passwordHash, undefined);
      assert.equal(
        data.wishlists.some((l: any) => l.id === bl.id),
        false,
      );
      const page = await (
        await publicList.GET(req("/x"), {
          params: Promise.resolve({ slug: al.slug }),
        })
      ).json();
      assert.equal(page.wishlist.ownerUsername, "alice");
    },
  );
  await t.test(
    "réservation : événement anniversaire mémorisé et date non exposée",
    async () => {
      const birthday = "2999-01-01";
      assert.equal(
        (
          await settings.PUT(
            req(
              "/x",
              "PUT",
              { birthdayUserIds: [a.id], birthdayDates: { [a.id]: birthday } },
              admin,
            ),
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await settings.PUT(
            req(
              "/x",
              "PUT",
              { birthdayDates: { [a.id]: "2026-02-30" } },
              admin,
            ),
          )
        ).status,
        400,
      );
      const created = await items.POST(
        req("/x", "POST", { name: "Cadeau futur" }, alice),
        context(al.id),
      );
      const id = (await created.json()).item.id;
      assert.equal(
        (await claims.POST(req("/x", "POST", {}), context(id))).status,
        200,
      );
      assert.equal(
        db.select().from(wishlistItems).where(eq(wishlistItems.id, id)).get()!
          .claimEventDate,
        birthday,
      );
      const publicResponse = await (
        await items.GET(req("/x"), context(al.id))
      ).text();
      assert.ok(!publicResponse.includes("claimEventDate"));
      assert.equal(
        (await settings.PUT(req("/x", "PUT", { birthdayDates: {} }, admin)))
          .status,
        200,
      );
      const undated = await items.POST(
        req("/x", "POST", { name: "Anniversaire sans date" }, alice),
        context(al.id),
      );
      const uid = (await undated.json()).item.id;
      assert.equal(
        (await claims.POST(req("/x", "POST", {}), context(uid))).status,
        200,
      );
      assert.equal(
        db.select().from(wishlistItems).where(eq(wishlistItems.id, uid)).get()!
          .claimEventDate,
        null,
      );
      assert.equal(
        (await archives.POST(req("/x", "POST", { ids: [uid] }, admin))).status,
        409,
      );
      db.delete(wishlistItems).where(eq(wishlistItems.id, uid)).run();
      assert.equal(
        (await settings.PUT(req("/x", "PUT", { birthdayUserIds: [] }, admin)))
          .status,
        200,
      );
      assert.equal(
        db.select().from(wishlistItems).where(eq(wishlistItems.id, id)).get()!
          .claimEventDate,
        birthday,
      );
      db.delete(wishlistItems).where(eq(wishlistItems.id, id)).run();
      const christmas = await items.POST(
        req("/x", "POST", { name: "Noël futur" }, alice),
        context(al.id),
      );
      const cid = (await christmas.json()).item.id;
      assert.equal(
        (await claims.POST(req("/x", "POST", {}), context(cid))).status,
        200,
      );
      const today = parisDate();
      const year = Number(today.slice(0, 4));
      assert.equal(
        db.select().from(wishlistItems).where(eq(wishlistItems.id, cid)).get()!
          .claimEventDate,
        `${today <= `${year}-12-25` ? year : year + 1}-12-25`,
      );
      db.delete(wishlistItems).where(eq(wishlistItems.id, cid)).run();
    },
  );
  await t.test(
    "archives : limites de date, listes partagées et droits",
    async () => {
      const make = (listId: string, name: string, date: string | null) =>
        db
          .insert(wishlistItems)
          .values({
            wishlistId: listId,
            name,
            claimedByToken: name,
            claimedAt: new Date(),
            claimEventDate: date,
          })
          .returning()
          .get()!;
      const ready = make(al.id, "Réservation ancienne", "2020-12-25");
      db.update(wishlistItems)
        .set({ claimedByToken: tokenHash("preuve-test") })
        .where(eq(wishlistItems.id, ready.id))
        .run();
      const future = make(al.id, "Réservation future", "2999-12-25");
      const unknown = make(al.id, "Sans date", null);
      const privateGift = make(bl.id, "Cadeau privé", "2020-12-25");
      assert.equal((await archives.GET(req("/x"))).status, 401);
      assert.equal(
        (await archives.GET(req("/x", "GET", undefined, alice))).status,
        403,
      );
      assert.equal(
        (await archives.POST(req("/x", "POST", { ids: [ready.id] }, alice)))
          .status,
        403,
      );
      const available = await (
        await archives.GET(req("/x", "GET", undefined, admin))
      ).json();
      assert.deepEqual(
        available.items.map((g: { id: string }) => g.id),
        [ready.id],
      );
      assert.equal(
        (
          await archives.POST(
            req("/x", "POST", { ids: [ready.id, future.id] }, admin),
          )
        ).status,
        409,
      );
      assert.equal(
        db
          .select()
          .from(wishlistItems)
          .where(eq(wishlistItems.id, ready.id))
          .get()!.isArchived,
        false,
      );
      for (const id of [future.id, unknown.id, privateGift.id])
        assert.equal(
          (await archives.POST(req("/x", "POST", { ids: [id] }, admin))).status,
          409,
        );
      assert.equal(
        (await archives.POST(req("/x", "POST", { ids: [ready.id] }, admin)))
          .status,
        200,
      );
      const saved = db
        .select()
        .from(wishlistItems)
        .where(eq(wishlistItems.id, ready.id))
        .get()!;
      assert.equal(saved.isArchived, true);
      assert.equal(saved.isPurchased, true);
      assert.ok(saved.claimedByToken);
      assert.equal(
        (
          await cancellations.POST(
            req("/x", "POST", {}, `claim_${ready.id}=preuve-test`),
            context(ready.id),
          )
        ).status,
        403,
      );
      assert.ok(
        db
          .select()
          .from(wishlistItems)
          .where(eq(wishlistItems.id, ready.id))
          .get()!.claimedByToken,
      );

      assert.equal(
        (await archives.POST(req("/x", "POST", { ids: [ready.id] }, admin)))
          .status,
        409,
      );
      assert.equal((await items.GET(req("/x"), context(al.id))).status, 200);
      const visible = await (await items.GET(req("/x"), context(al.id))).json();
      assert.ok(!visible.items.some((i: { id: string }) => i.id === ready.id));
      const own = await (
        await items.GET(
          req("/x?manage=1", "GET", undefined, alice),
          context(al.id),
        )
      ).json();
      assert.ok(own.items.some((i: { id: string }) => i.id === ready.id));
      for (const g of [ready, future, unknown, privateGift])
        db.delete(wishlistItems).where(eq(wishlistItems.id, g.id)).run();
    },
  );
  await t.test(
    "anniversaire : sélection réservée à l’admin, validée et non publique",
    async () => {
      const select = (birthdayUserIds: unknown, cookie = admin) =>
        settings.PUT(req("/api/settings", "PUT", { birthdayUserIds }, cookie));
      const read = async () =>
        (await accounts.GET(req("/api/users", "GET", undefined, admin))).json();
      assert.deepEqual((await read()).birthdayUserIds, []);
      assert.equal((await select([a.id], "")).status, 401);
      assert.equal((await select([a.id], alice)).status, 403);
      assert.equal((await select([a.id, a.id])).status, 200);
      for (const invalid of [
        null,
        a.id,
        [a.id, "absent"],
        [123],
        [null],
        [{}],
      ]) {
        assert.equal((await select(invalid)).status, 400);
      }
      const adminView = await read();
      assert.deepEqual(adminView.birthdayUserIds, [a.id]);
      assert.equal(
        adminView.users.find((u: { id: string }) => u.id === a.id).sharedCount,
        1,
      );
      assert.equal(
        adminView.users.find((u: { id: string }) => u.id === b.id).sharedCount,
        0,
      );
      for (const route of [settings, publicLists]) {
        const response = await route.GET(req("/x"));
        const body = await response.text();
        assert.ok(!body.includes(a.id));
        assert.ok(!body.includes("birthdayUserIds"));
      }
      assert.equal((await select([])).status, 200);
    },
  );
  await t.test(
    "anniversaire : une ou plusieurs personnes, listes privées et retour à l’accueil normal",
    async () => {
      const select = async (birthdayUserIds: string[]) => {
        const response = await settings.PUT(
          req("/api/settings", "PUT", { birthdayUserIds }, admin),
        );
        assert.equal(response.status, 200);
      };
      const home = async (ids: string[], enabled: boolean) => {
        const result = await (await publicLists.GET(req("/x"))).json();
        assert.equal(result.birthdayMode, enabled);
        assert.deepEqual(
          result.wishlists.map((l: { id: string }) => l.id).sort(),
          ids.sort(),
        );
      };
      const create = async (slug: string, cookie: string) => {
        const result = await lists.POST(
          req("/x", "POST", { name: slug, slug, isPublic: true }, cookie),
        );
        assert.equal(result.status, 200);
        return (await result.json()).wishlist.id as string;
      };
      await home([al.id], false);
      await select([b.id]);
      await home([], true);
      assert.equal(
        (
          await publicList.GET(req("/x"), {
            params: Promise.resolve({ slug: al.slug }),
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await publicList.GET(req("/x"), {
            params: Promise.resolve({ slug: bl.slug }),
          })
        ).status,
        404,
      );
      const second = await create("deuxieme", alice);
      const other = await create("autre", bob);
      await home([other], true);
      await select([a.id]);
      await home([al.id, second], true);
      await select([a.id, b.id]);
      await home([al.id, second, other], true);
      await list.PATCH(
        req("/x", "PATCH", { isPublic: false }, alice),
        context(second),
      );
      await home([al.id, other], true);
      await select([a.id]);
      await select([]);
      await home([al.id, other], false);
      await list.DELETE(req("/x", "DELETE", undefined, alice), context(second));
      await list.DELETE(req("/x", "DELETE", undefined, bob), context(other));
    },
  );
  await t.test(
    "participation : plafond, montant exact, preuve privée et remboursement à Noël",
    async () => {
      const create = (body: unknown) =>
        items.POST(req("/x", "POST", body, alice), context(al.id));
      for (const body of [
        { name: "NAS", giftMode: "contribution" },
        { name: "NAS", giftMode: "contribution", price: 0 },
        { name: "NAS", giftMode: "contribution", price: 500.001 },
        {
          name: "NAS",
          giftMode: "contribution",
          price: 500,
          paymentUrl: "javascript:alert(1)",
        },
        {
          name: "NAS",
          giftMode: "contribution",
          price: 500,
          paymentUrl: "http://paypal.me/test",
        },
        {
          name: "NAS",
          giftMode: "contribution",
          price: 500,
          paymentDate: "2026-02-30",
        },
      ])
        assert.equal((await create(body)).status, 400);
      const created = await create({
        name: "NAS déjà acheté",
        giftMode: "contribution",
        price: 500,
        paymentUrl: "https://paypal.me/exemple",
        paymentDate: "2026-12-25",
      });
      assert.equal(created.status, 200, await created.clone().text());
      const nas = (await created.json()).item;
      const save = (amount: unknown, cookie = "") =>
        participation.POST(
          req("/x", "POST", { amount }, cookie),
          context(nas.id),
        );
      assert.equal((await save(50, alice)).status, 403);
      assert.equal(
        (
          await participation.POST(
            req("/x", "POST", { amount: 50 }),
            context(gift.id),
          )
        ).status,
        409,
      );
      assert.equal(
        (await claims.POST(req("/x", "POST", {}), context(nas.id))).status,
        409,
      );
      for (const invalid of [
        0,
        -10,
        "0.001",
        "1e2",
        "50x",
        null,
        [],
        "Infinity",
      ])
        assert.equal((await save(invalid)).status, 400);
      const saved = await save("50,25");
      assert.equal(saved.status, 200);
      const ownCookie = `participation_${nas.id}=${saved.cookies.get(`participation_${nas.id}`)!.value}`;
      assert.ok(saved.cookies.get(`participation_${nas.id}`)?.httpOnly);
      const view = async (cookie = "") =>
        (
          await (
            await items.GET(req("/x", "GET", undefined, cookie), context(al.id))
          ).json()
        ).items.find((i: any) => i.id === nas.id);
      let state = await view();
      assert.equal(state.contributionTotalCents, 5025);
      assert.equal(state.myContributionCents, 0);
      assert.equal(state.tokenHash, undefined);
      assert.equal(state.paymentDate, "2026-12-25");
      assert.equal((await view(ownCookie)).myContributionCents, 5025);
      assert.equal((await view(alice)).contributionTotalCents, 5025);
      assert.equal((await save(50, ownCookie)).status, 200);
      assert.equal(
        (await view()).contributionCount,
        1,
        "Modifier remplace le montant",
      );
      const parallel = await Promise.all([save(450), save(450)]);
      assert.deepEqual(parallel.map((r) => r.status).sort(), [200, 409]);
      const otherCookie = `participation_${nas.id}=${parallel.find((r) => r.ok)!.cookies.get(`participation_${nas.id}`)!.value}`;
      state = await view();
      assert.equal(state.contributionTotalCents, 50000);
      assert.equal((await save(1)).status, 409);
      assert.equal((await save(51, ownCookie)).status, 409);
      assert.equal(
        (await participation.DELETE(req("/x", "DELETE"), context(nas.id)))
          .status,
        403,
      );
      for (const body of [
        { giftMode: "gift" },
        { currency: "USD" },
        { price: 499 },
      ])
        assert.equal(
          (await item.PATCH(req("/x", "PATCH", body, alice), context(nas.id)))
            .status,
          409,
        );
      assert.equal(
        (
          await participation.DELETE(
            req("/x", "DELETE", undefined, ownCookie),
            context(nas.id),
          )
        ).status,
        200,
      );
      assert.equal((await view()).contributionTotalCents, 45000);
      await item.PATCH(
        req("/x", "PATCH", { isArchived: true }, alice),
        context(nas.id),
      );
      assert.equal((await save(20)).status, 404);
      assert.equal(
        (
          await participation.DELETE(
            req("/x", "DELETE", undefined, otherCookie),
            context(nas.id),
          )
        ).status,
        200,
      );
      await item.DELETE(req("/x", "DELETE", undefined, alice), context(nas.id));
      assert.equal(
        db
          .select()
          .from(contributions)
          .where(eq(contributions.itemId, nas.id))
          .all().length,
        0,
      );
    },
  );
  let proof = "";
  await t.test(
    "réservation atomique et annulation avec preuve seulement",
    async () => {
      const results = await Promise.all([
        claims.POST(req("/x", "POST", { name: "Mamie" }), context(gift.id)),
        claims.POST(req("/x", "POST", { name: "Papi" }), context(gift.id)),
      ]);
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
      const won = results.find((r) => r.ok)!;
      proof = `claim_${gift.id}=${won.cookies.get("claim_" + gift.id)!.value}`;
      const publicData = await (
        await items.GET(req("/x"), context(al.id))
      ).json();
      assert.equal(publicData.items[0].claimedByToken, undefined);
      assert.equal(publicData.items[0].canCancel, false);
      const owner = await (
        await items.GET(
          req("/x?manage=1", "GET", undefined, alice),
          context(al.id),
        )
      ).json();
      assert.equal(owner.items[0].claimedAt, null);
      assert.equal(owner.items[0].claimedByName, null);
      assert.equal(
        (await cancellations.POST(req("/x", "POST", {}), context(gift.id)))
          .status,
        403,
      );
      assert.equal(
        (await cancellations.POST(req("/x", "POST", {}, bob), context(gift.id)))
          .status,
        403,
      );
      const mine = await (
        await items.GET(req("/x", "GET", undefined, proof), context(al.id))
      ).json();
      assert.equal(mine.items[0].canCancel, true);
      assert.equal(
        (
          await cancellations.POST(
            req("/x", "POST", {}, proof),
            context(gift.id),
          )
        ).status,
        200,
      );
      assert.equal(
        (await claims.POST(req("/x", "POST", {}, alice), context(gift.id)))
          .status,
        403,
      );
    },
  );
  await t.test(
    "mot de passe familial contrôlé côté serveur, hash jamais public",
    async () => {
      const r = await settings.PUT(
        req(
          "/api/settings",
          "PUT",
          { passwordLockEnabled: true, passwordLock: "Family-password-123" },
          admin,
        ),
      );
      assert.equal(r.status, 200);
      const publicSettings = await (
        await settings.GET(req("/api/settings"))
      ).json();
      assert.equal(publicSettings.settings.passwordLockHash, undefined);
      assert.equal((await items.GET(req("/x"), context(al.id))).status, 403);
      assert.equal(
        (await claims.POST(req("/x", "POST", {}), context(gift.id))).status,
        403,
      );
      assert.equal(
        (await items.GET(req("/x", "GET", undefined, bob), context(al.id)))
          .status,
        200,
      );
      assert.equal(
        (
          await participation.POST(
            req("/x", "POST", { amount: 50 }),
            context(gift.id),
          )
        ).status,
        403,
      );
      await settings.PUT(
        req("/api/settings", "PUT", { birthdayUserIds: [a.id] }, admin),
      );
      assert.equal((await publicLists.GET(req("/x"))).status, 403);
      const unlock = await lock.POST(
        req("/api/lock", "POST", { password: "Family-password-123" }),
      );
      assert.equal(unlock.status, 200);
      const access =
        "site_unlocked=" + unlock.cookies.get("site_unlocked")!.value;
      assert.equal(
        (await items.GET(req("/x", "GET", undefined, access), context(al.id)))
          .status,
        200,
      );
      assert.equal(
        (
          await items.GET(
            req("/x", "GET", undefined, "site_unlocked=true"),
            context(al.id),
          )
        ).status,
        403,
      );
    },
  );
  await t.test(
    "nouveau mot de passe : anciennes sessions invalidées",
    async () => {
      const token = alice.split("=")[1];
      assert.ok(verifyAccessToken(token));
      const r = await changePassword.POST(
        req(
          "/x",
          "POST",
          {
            currentPassword: "Test-password-123456",
            password: "New-password-123456",
          },
          alice,
        ),
      );
      assert.equal(r.status, 200);
      assert.equal(verifyAccessToken(token), null);
    },
  );
});
test("Protection des mutations contre les origines externes", () => {
  assert.equal(
    proxy(
      new NextRequest("http://localhost:3000/api/users", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    ).status,
    403,
  );
  assert.equal(
    proxy(
      new NextRequest("http://localhost:3000/api/users", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      }),
    ).status,
    200,
  );
});
test.after(() => rmSync(dir, { recursive: true, force: true }));

test("rappel calendrier : date de Noël, montant et texte échappé", () => {
  const calendar = paymentReminder({
    date: "2026-12-25",
    itemName: "NAS\nBEGIN:EVIL",
    amount: "50,00 €",
    paymentUrl: "https://paypal.me/exemple",
    uid: "test",
    now: new Date("2026-11-29T12:00:00Z"),
  });
  assert.match(calendar, /DTSTART:20261225T090000/);
  assert.match(calendar, /BEGIN:VALARM/);
  assert.match(calendar, /DTSTAMP:20261129T120000Z/);
  assert.equal(calendar.includes("\r\nBEGIN:EVIL"), false);
  assert.ok(calendar.replace(/\r\n /g, "").includes("50\\,00 €"));
  for (const line of calendar.split("\r\n"))
    assert.ok(Buffer.byteLength(line) <= 75);
  assert.throws(() =>
    paymentReminder({
      date: "2026-02-30",
      itemName: "NAS",
      amount: "50 €",
      uid: "test",
    }),
  );
});
