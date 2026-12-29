"use client";

import { useState } from "react";
import { settingsApi, type SessionUser } from "@/lib/api";

export type FamilyAccounts = {
  users: (SessionUser & { sharedCount: number })[];
  birthdayUserIds: string[];
  birthdayDates: Record<string, string>;
};

export default function BirthdaySection({
  accounts,
  onSave,
  onRefresh,
}: {
  accounts: FamilyAccounts;
  onSave: (ids: string[]) => void;
  onRefresh: () => Promise<FamilyAccounts | null>;
}) {
  const { users, birthdayUserIds } = accounts;
  const [draft, setDraft] = useState<string[] | null>(null);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = birthdayUserIds.length > 0;
  const names = users
    .filter((u) => birthdayUserIds.includes(u.id))
    .map((u) => u.displayName);
  const shared = users
    .filter((u) => draft?.includes(u.id))
    .reduce((n, u) => n + u.sharedCount, 0);

  async function save(ids: string[]) {
    setBusy(true);
    setError("");
    try {
      await settingsApi.updateSettings({
        birthdayUserIds: ids,
        birthdayDates: Object.fromEntries(
          Object.entries(dates).filter(([, value]) => value),
        ),
      });
      onSave(ids);
      setDraft(null);
    } catch (e) {
      setError(
        e && typeof e === "object" && "message" in e
          ? String(e.message)
          : "Impossible d’enregistrer la sélection.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="birthdays"
      className="mb-4 rounded-xl border border-indigo-200 bg-white p-4 dark:bg-gray-800 dark:border-indigo-800 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="birthdays" className="font-bold text-lg">
            Mode anniversaire
          </h2>
          <p
            role="status"
            className="text-sm text-indigo-700 dark:text-indigo-300 wrap-anywhere"
          >
            {active
              ? "Activé pour " + new Intl.ListFormat("fr").format(names)
              : "Désactivé"}
          </p>
        </div>
        {draft === null && (
          <button
            type="button"
            className="min-h-11 rounded-lg bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 px-4 font-medium cursor-pointer"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              const latest = await onRefresh();
              if (latest) {
                setDraft(latest.birthdayUserIds);
                setDates(latest.birthdayDates || {});
              }
              setBusy(false);
            }}
          >
            {active ? "Modifier" : "Configurer"}
          </button>
        )}
      </div>
      {draft !== null && (
        <fieldset
          disabled={busy}
          className="mt-4 min-w-0 border-t border-gray-200 dark:border-gray-700"
        >
          <legend className="sr-only">Personnes à fêter</legend>
          <p className="my-3 text-sm">
            Choisissez une ou plusieurs personnes. Seules leurs listes partagées
            apparaîtront sur l’accueil. Les autres listes partagées resteront
            accessibles par lien direct.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {users.map((u) => {
              const checked = draft.includes(u.id);
              return (
                <label
                  key={u.id}
                  className={`flex cursor-pointer gap-3 items-center p-3 border rounded-lg ${checked ? "bg-indigo-50 border-indigo-500 dark:bg-indigo-950" : "border-gray-200 dark:border-gray-600"}`}
                >
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-indigo-600"
                    checked={checked}
                    onChange={() =>
                      setDraft(
                        checked
                          ? draft.filter((id) => id !== u.id)
                          : [...draft, u.id],
                      )
                    }
                  />
                  <span className="min-w-0 wrap-anywhere">
                    <span className="font-semibold">{u.displayName}</span>
                    <span className="block text-sm text-gray-600 dark:text-gray-300">
                      @{u.username} ·{" "}
                      {u.sharedCount === 0
                        ? "Aucune liste partagée"
                        : u.sharedCount === 1
                          ? "1 liste partagée"
                          : u.sharedCount + " listes partagées"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {users
            .filter((u) => draft.includes(u.id))
            .map((u) => (
              <label key={u.id} className="block mt-3 text-sm font-medium">
                Date de l’anniversaire de {u.displayName}
                <input
                  type="date"
                  value={dates[u.id] || ""}
                  onChange={(e) =>
                    setDates({ ...dates, [u.id]: e.target.value })
                  }
                  className="block mt-1 min-h-11 w-full sm:w-auto border rounded-lg p-2"
                />
              </label>
            ))}
          <p className="mt-2 text-sm">
            Renseignez la date pour permettre l’archivage des nouvelles
            réservations cinq jours après. Sans date, elles restent protégées.
          </p>
          <p className="mt-3 text-sm" role="status">
            {!draft.length
              ? "Sélectionnez au moins une personne."
              : !shared
                ? "Attention, l’accueil restera vide tant que ces personnes n’auront pas partagé de liste."
                : shared === 1
                  ? "1 liste apparaîtra sur l’accueil."
                  : shared + " listes apparaîtront sur l’accueil."}
          </p>
          {error && (
            <p role="alert" className="mt-2 text-red-600 dark:text-red-300">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={!draft.length}
              onClick={() => save(draft)}
              className="min-h-11 cursor-pointer px-4 rounded-lg bg-indigo-600 font-medium text-white disabled:opacity-50"
            >
              {active ? "Enregistrer" : "Activer le mode anniversaire"}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="min-h-11 px-4 rounded-lg border cursor-pointer"
            >
              Annuler
            </button>
            {active && (
              <button
                type="button"
                onClick={() => save([])}
                className="min-h-11 sm:ml-auto text-red-700 dark:text-red-300 cursor-pointer"
              >
                Désactiver le mode anniversaire
              </button>
            )}
          </div>
        </fieldset>
      )}
    </section>
  );
}
