"use client";
import { useEffect, useState } from "react";
import BirthdaySection, { type FamilyAccounts } from "./BirthdaySection";
export default function AccountsSection() {
  const [accounts, setAccounts] = useState<FamilyAccounts | null>(null);
  const [failed, setFailed] = useState(false);
  const users = accounts?.users ?? [];
  const [username, setUsername] = useState(""),
    [displayName, setDisplayName] = useState(""),
    [password, setPassword] = useState("");
  const [target, setTarget] = useState(""),
    [reset, setReset] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const load = () =>
    fetch("/api/users")
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data: FamilyAccounts = await r.json();
        setAccounts(data);
        setFailed(false);
        return data;
      })
      .catch(() => {
        setFailed(true);
        return null;
      });
  useEffect(() => {
    void load();
  }, []);
  const submit = async (e: React.FormEvent, method: "POST" | "PATCH") => {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/users", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          method === "POST"
            ? { username, displayName, password }
            : { id: target, password: reset },
        ),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (method === "POST") {
        setUsername("");
        setDisplayName("");
        setPassword("");
        setMessage(
          "Compte créé avec une première liste privée. Transmettez les identifiants à cette personne.",
        );
      } else {
        setReset("");
        setMessage(
          "Mot de passe remplacé. Les anciennes sessions sont déconnectées.",
        );
      }
      await load();
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Impossible de modifier le compte.",
      );
    } finally {
      setBusy(false);
    }
  };
  const input = "border rounded p-2 dark:bg-gray-800 min-w-0";
  return (
    <>
      {failed && (
        <p role="alert" className="mb-3">
          Comptes indisponibles.{" "}
          <button className="underline" onClick={load}>
            Réessayer
          </button>
        </p>
      )}
      {accounts && (
        <BirthdaySection
          accounts={accounts}
          onRefresh={load}
          onSave={(ids) =>
            setAccounts(
              (current) => current && { ...current, birthdayUserIds: ids },
            )
          }
        />
      )}
      <details className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 mb-3 wrap-anywhere">
        <summary className="cursor-pointer font-semibold">
          Comptes de la famille
        </summary>
        <div className="mt-4">
          <p className="text-sm text-gray-500 mb-4">
            Chaque personne gère uniquement ses propres listes. Les visiteurs
            peuvent réserver sans compte.
          </p>
          <ul className="mb-5 space-y-1">
            {users.map((u) => (
              <li key={u.id}>
                {u.displayName}{" "}
                <span className="text-sm text-gray-500">
                  (@{u.username}
                  {u.role === "admin" ? " · administrateur" : ""})
                </span>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => submit(e, "POST")}
            className="grid sm:grid-cols-2 gap-3"
          >
            <label className="grid gap-1">
              Prénom ou nom affiché
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={input}
              />
            </label>
            <label className="grid gap-1">
              Identifiant
              <input
                required
                minLength={3}
                pattern="[a-z0-9][a-z0-9_-]{2,39}"
                autoComplete="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={input}
              />
            </label>
            <label className="grid gap-1">
              Mot de passe initial (12 caractères minimum)
              <input
                type="password"
                required
                minLength={12}
                maxLength={1024}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={input}
              />
            </label>
            <button
              disabled={busy}
              className="self-end rounded bg-indigo-600 text-white p-2 disabled:opacity-50"
            >
              Créer le compte et sa liste
            </button>
          </form>
          <details className="mt-5">
            <summary className="cursor-pointer">
              Réinitialiser le mot de passe d’un compte
            </summary>
            <form
              onSubmit={(e) => submit(e, "PATCH")}
              className="grid sm:grid-cols-3 gap-3 mt-3"
            >
              <label className="grid gap-1">
                Compte
                <select
                  required
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className={input}
                >
                  <option value="">Choisir…</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                Nouveau mot de passe
                <input
                  type="password"
                  required
                  minLength={12}
                  maxLength={1024}
                  autoComplete="new-password"
                  value={reset}
                  onChange={(e) => setReset(e.target.value)}
                  className={input}
                />
              </label>
              <button
                disabled={busy}
                className="self-end border rounded p-2 disabled:opacity-50"
              >
                Réinitialiser
              </button>
            </form>
          </details>
          <p role="status" className="mt-3 text-sm">
            {message}
          </p>
        </div>
      </details>
    </>
  );
}
