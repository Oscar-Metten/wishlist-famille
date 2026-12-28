import test from "node:test";
import assert from "node:assert/strict";
import {
  archiveUnlockDate,
  parisDate,
  validEventDate,
} from "../lib/event-date";

test("Délai de cinq jours et changement d’année", () => {
  assert.equal(archiveUnlockDate("2026-12-25"), "2026-12-30");
  assert.equal(archiveUnlockDate("2026-12-29"), "2027-01-03");
  assert.equal(archiveUnlockDate("2028-02-27"), "2028-03-03");
  assert.equal(validEventDate("2026-02-29"), false);
  assert.throws(() => archiveUnlockDate("2026-02-30"));
});

test("Le jour de déblocage suit le fuseau de Paris", () => {
  assert.equal(parisDate(new Date("2026-12-29T22:59:59Z")), "2026-12-29");
  assert.equal(parisDate(new Date("2026-12-29T23:00:00Z")), "2026-12-30");
  assert.equal(parisDate(new Date("2026-06-29T22:00:00Z")), "2026-06-30");
});
