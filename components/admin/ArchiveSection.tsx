"use client";
import { useState } from "react";

type Gift = { id: string; name: string; list: string; owner: string | null };
export default function ArchiveSection({ onChange }: { onChange: () => void }) {
  const [items, setItems] = useState<Gift[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    try {
      const r = await fetch("/api/admin/archives");
      if (!r.ok) throw new Error();
      setItems((await r.json()).items);
      setSelected([]);
    } catch {
      setMessage("Impossible de charger les cadeaux.");
    }
  };
  return (
    <section
      aria-labelledby="archive-title"
      className="mb-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4"
    >
      <h2 id="archive-title" className="font-bold text-lg">
        Cadeaux reçus
      </h2>
      <p className="text-sm mt-1">
        Les cadeaux réservés sur les listes partagées apparaissent cinq jours
        après leur événement.
      </p>
      {items === null ? (
        <button
          className="mt-3 min-h-11 rounded-lg bg-indigo-600 text-white px-4"
          onClick={load}
        >
          Voir les cadeaux disponibles
        </button>
      ) : (
        <>
          {items.length === 0 ? (
            <p className="mt-3">Aucun cadeau disponible pour le moment.</p>
          ) : (
            <>
              <div className="mt-3 space-y-2">
                {items.map((i) => (
                  <label
                    key={i.id}
                    className="flex items-center gap-3 p-3 border rounded-lg"
                  >
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={selected.includes(i.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, i.id]
                            : selected.filter((id) => id !== i.id),
                        )
                      }
                    />
                    <span>
                      <strong>{i.name}</strong>
                      <span className="block text-sm">
                        {i.list} · {i.owner || "Famille"}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <button
                disabled={!selected.length || busy}
                className="mt-3 min-h-11 w-full sm:w-auto px-4 rounded-lg bg-indigo-600 text-white disabled:opacity-50"
                onClick={async () => {
                  if (
                    !confirm(
                      "Marquer les cadeaux sélectionnés comme reçus et les archiver ?",
                    )
                  )
                    return;
                  setBusy(true);
                  try {
                    const r = await fetch("/api/admin/archives", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ ids: selected }),
                    });
                    if (!r.ok) {
                      setMessage(
                        "Impossible d’archiver cette sélection. Actualisez la liste.",
                      );
                      return;
                    }
                    await load();
                    onChange();
                    setMessage("Les cadeaux ont été archivés.");
                  } catch {
                    setMessage("Connexion impossible. Réessayez.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Marquer comme reçus et archiver
              </button>
            </>
          )}
          <button
            className="ml-3 min-h-11 underline"
            onClick={() => setItems(null)}
          >
            Fermer
          </button>
        </>
      )}
      <p role="status" className="text-sm mt-2">
        {message}
      </p>
    </section>
  );
}
