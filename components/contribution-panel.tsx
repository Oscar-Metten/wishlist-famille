"use client";
import { useId, useState } from "react";
import { contributionsApi, type Item } from "@/lib/api";
import { paymentReminder } from "@/lib/reminder";
import { formatPrice } from "@/lib/format";

export default function ContributionPanel({
  item,
  isOwner,
  onChange,
}: {
  item: Item;
  isOwner: boolean;
  onChange: () => Promise<void>;
}) {
  const fieldId = useId();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const total = item.contributionTotalCents || 0;
  const mine = item.myContributionCents || 0;
  const target = Math.round((item.price || 0) * 100);
  const remaining = Math.max(0, target - total);
  const money = (cents: number) => formatPrice(cents / 100, item.currency);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await contributionsApi.save(item.id, amount);
      await onChange();
      setEditing(false);
      setMessage(
        "Montant enregistré. Aucun paiement n’a été effectué : vous pouvez envoyer l’argent directement au propriétaire du cadeau.",
      );
    } catch (e: unknown) {
      setMessage(
        (e as { message?: string }).message ||
          "Impossible d’enregistrer la participation.",
      );
      await onChange();
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (
      busy ||
      !confirm(
        "Annuler votre participation déclarée ? Aucun paiement n’est annulé par le site.",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      await contributionsApi.cancel(item.id);
      await onChange();
      setEditing(false);
      setMessage("Participation annulée sur le site.");
    } catch (e: unknown) {
      setMessage(
        (e as { message?: string }).message ||
          "Impossible d’annuler la participation.",
      );
    } finally {
      setBusy(false);
    }
  };
  const reminder = () => {
    if (!item.paymentDate || !mine) return;
    const content = paymentReminder({
      date: item.paymentDate,
      itemName: item.name,
      amount: money(mine),
      paymentUrl: item.paymentUrl,
      uid: crypto.randomUUID(),
    });
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "rappel-participation.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(
      "Rappel téléchargé : ouvrez-le et ajoutez-le à votre calendrier pour être prévenu à 9 h le jour choisi.",
    );
  };
  return (
    <section
      className="mt-5 rounded-lg bg-indigo-50 dark:bg-indigo-950 p-4"
      aria-label={`Participations pour ${item.name}`}
    >
      <h3 className="font-semibold">Participation à un cadeau déjà acheté</h3>
      <p className="mt-2">
        {money(total)} de participations déclarées sur {money(target)}
      </p>
      <progress
        className="w-full mt-3 accent-indigo-600"
        value={total}
        max={target || 1}
        aria-label="Part du cadeau couverte par les participations déclarées"
      />
      <p className="font-medium mt-1">
        {remaining ? `${money(remaining)} restants` : "Objectif atteint !"}
      </p>
      <p className="text-sm mt-2 text-gray-600 dark:text-gray-300">
        {isOwner
          ? item.paymentUrl
            ? "Vue propriétaire : vos proches peuvent participer sans compte. Après avoir enregistré leur montant, ils voient votre lien de remboursement."
            : "Vue propriétaire : vos proches peuvent participer sans compte, puis vous envoyer l’argent directement."
          : item.paymentUrl
            ? "Sans compte : choisissez un montant et enregistrez votre participation. Le lien pour envoyer l’argent s’affichera ensuite."
            : "Sans compte : choisissez un montant et enregistrez votre participation. Vous pourrez envoyer l’argent directement au propriétaire du cadeau."}
      </p>
      <p className="text-sm mt-2 text-gray-600 dark:text-gray-300">
        Aucun paiement n’est effectué automatiquement.
      </p>
      {item.paymentDate && (
        <p className="mt-3 font-medium">
          Envoi de l’argent souhaité à partir du{" "}
          {new Intl.DateTimeFormat("fr-FR", {
            dateStyle: "long",
            timeZone: "UTC",
          }).format(new Date(item.paymentDate))}
          . Vous pouvez déclarer votre participation dès maintenant.
        </p>
      )}
      {mine > 0 && !isOwner && (
        <div className="flex flex-wrap gap-3 mt-3">
          {item.paymentUrl && (
            <a
              href={item.paymentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-11 underline"
            >
              Ouvrir le lien de remboursement
            </a>
          )}
          {item.paymentDate && (
            <button
              type="button"
              onClick={reminder}
              className="inline-flex items-center min-h-11 underline"
            >
              Ajouter un rappel au calendrier
            </button>
          )}
        </div>
      )}
      {!isOwner && (
        <>
          {mine > 0 && (
            <p className="mt-3">
              Votre participation : {money(mine)}. Vous pouvez la modifier ou
              l’annuler depuis ce navigateur.
            </p>
          )}
          {editing ? (
            <form onSubmit={save} className="mt-4 space-y-3">
              <label htmlFor={fieldId} className="block font-medium">
                Votre participation ({item.currency})
              </label>
              <input
                id={fieldId}
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                max={(remaining + mine) / 100}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="block min-h-11 w-full sm:w-56 border rounded-lg p-2 dark:bg-gray-900"
              />
              <p className="text-sm">
                Seul le total est visible des autres. Conservez ce navigateur
                pour retrouver votre participation.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  disabled={busy}
                  className="w-full sm:w-auto min-h-11 bg-indigo-600 text-white rounded-lg px-4 py-2 disabled:opacity-50"
                >
                  {busy ? "Enregistrement…" : "Enregistrer ma participation"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center min-h-11 underline"
                >
                  Fermer
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-3 mt-4">
              {(remaining > 0 || mine > 0) && (
                <button
                  disabled={busy}
                  onClick={() => {
                    setAmount(mine ? String(mine / 100) : "");
                    setMessage("");
                    setEditing(true);
                  }}
                  className="w-full sm:w-auto min-h-11 bg-indigo-600 text-white rounded-lg px-4 py-2 disabled:opacity-50"
                >
                  {mine ? "Modifier ma participation" : "Participer"}
                </button>
              )}
              {mine > 0 && (
                <button
                  disabled={busy}
                  onClick={cancel}
                  className="inline-flex items-center min-h-11 underline disabled:opacity-50"
                >
                  Annuler ma participation
                </button>
              )}
            </div>
          )}
        </>
      )}
      <p role="status" className="mt-3 text-sm">
        {message}
      </p>
    </section>
  );
}
