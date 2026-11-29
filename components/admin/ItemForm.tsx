"use client";

import { useState, useId } from "react";
import ItemImagesEditor from "./ItemImagesEditor";
import { itemImageUrls } from "@/lib/item-images";
import PurchaseUrlFields from "./PurchaseUrlFields";
import { type Item, scrapingApi } from "@/lib/api";

interface ItemFormProps {
  item?: Partial<Item>;
  onSubmit: (item: Partial<Item>) => Promise<void>;
  onCancel: () => void;
  mode: "create" | "edit";
  error?: string;
}

export default function ItemForm({
  item,
  onSubmit,
  onCancel,
  mode,
  error,
}: ItemFormProps) {
  const fieldId = useId();
  const [formData, setFormData] = useState<Partial<Item>>(
    item
      ? { ...item, imageUrls: itemImageUrls(item) }
      : {
          name: "",
          description: "",
          price: null,
          currency: "EUR",
          quantity: 1,
          giftMode: "gift",
          imageUrl: "",
          imageUrls: [],
          purchaseUrls: [],
        },
  );
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState("");
  const importProduct = async () => {
    setImporting(true);
    setImportMessage("");
    try {
      const url = new URL(importUrl);
      const data = await scrapingApi.scrapeUrl(url.href);
      setFormData((prev) => ({
        ...prev,
        name: prev.name || data.title || "",
        description: prev.description || data.description || "",
        price: prev.price ?? data.price ?? null,
        currency:
          prev.price != null
            ? prev.currency
            : data.currency || prev.currency || "EUR",
        imageUrl: prev.imageUrl || data.imageUrl || "",
        imageUrls: itemImageUrls(prev).length
          ? itemImageUrls(prev)
          : data.imageUrl
            ? [data.imageUrl]
            : [],
        purchaseUrls: (prev.purchaseUrls || []).some(
          (link) => link.url === url.href,
        )
          ? prev.purchaseUrls
          : [
              ...(prev.purchaseUrls || []),
              { label: url.hostname.replace(/^www\./, ""), url: url.href },
            ],
      }));
      setImportMessage(
        data.title || data.imageUrl || data.price != null
          ? "Informations récupérées. Vérifiez la référence, le prix et la photo avant d’enregistrer."
          : "Le lien a été ajouté, mais cette boutique ne fournit pas de fiche exploitable. Complétez les informations manuellement.",
      );
    } catch (e: any) {
      try {
        const url = new URL(importUrl);
        if (["http:", "https:"].includes(url.protocol))
          setFormData((prev) => ({
            ...prev,
            purchaseUrls: (prev.purchaseUrls || []).some(
              (link) => link.url === url.href,
            )
              ? prev.purchaseUrls
              : [
                  ...(prev.purchaseUrls || []),
                  { label: url.hostname.replace(/^www\./, ""), url: url.href },
                ],
          }));
      } catch {}
      setImportMessage(
        e.message ||
          "Import impossible. Vous pouvez remplir la fiche manuellement.",
      );
    } finally {
      setImporting(false);
    }
  };
  const [isImageUploading, setIsImageUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmit(formData);
    } catch {
      /* Le parent affiche l’erreur et garde le formulaire ouvert. */
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-4 p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
    >
      <h5 className="text-base font-medium text-gray-900 dark:text-white mb-3">
        {mode === "create" ? "Ajouter une idée cadeau" : "Modifier le cadeau"}
      </h5>
      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-400 rounded-lg text-base">
          {error}
        </div>
      )}
      <div className="mb-5 rounded-lg bg-indigo-50 dark:bg-gray-900 p-4">
        <label
          htmlFor={`${fieldId}-product-url`}
          className="block font-medium mb-2"
        >
          Préremplir depuis une boutique
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id={`${fieldId}-product-url`}
            type="url"
            placeholder="https://www.lego.com/fr-fr/product/..."
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            className="border rounded p-2 flex-1 min-w-0 dark:bg-gray-800"
          />
          <button
            type="button"
            onClick={importProduct}
            disabled={importing || !importUrl}
            className="rounded bg-indigo-600 text-white px-4 py-2 disabled:opacity-50"
          >
            {importing ? "Récupération…" : "Récupérer les infos"}
          </button>
        </div>
        <p role="status" className="text-sm mt-2">
          {importMessage ||
            "Les champs déjà remplis sont conservés. Certaines boutiques demandent une saisie manuelle."}
        </p>
      </div>
      <fieldset className="mb-5 space-y-2">
        <legend className="font-medium mb-2">Type de cadeau</legend>
        <label className="flex gap-2 items-center">
          <input
            type="radio"
            name={`${fieldId}-mode`}
            checked={(formData.giftMode || "gift") === "gift"}
            onChange={() =>
              setFormData((prev) => ({ ...prev, giftMode: "gift" }))
            }
          />
          Idée cadeau à offrir
        </label>
        <label className="flex gap-2 items-center">
          <input
            type="radio"
            name={`${fieldId}-mode`}
            checked={formData.giftMode === "contribution"}
            onChange={() => {
              const now = new Date();
              const year =
                now.getFullYear() +
                (now.getMonth() === 11 && now.getDate() > 25 ? 1 : 0);
              setFormData((prev) => ({
                ...prev,
                giftMode: "contribution",
                paymentDate: prev.paymentDate || `${year}-12-25`,
              }));
            }}
          />
          Déjà acheté — participation libre
        </label>
        {formData.giftMode === "contribution" && (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Indiquez le coût total de votre achat. Vos proches pourront déclarer
            un montant pour vous aider à le financer. Le remboursement se fait
            directement entre vous, en dehors du site.
          </p>
        )}
      </fieldset>
      {formData.giftMode === "contribution" && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              className="block font-medium mb-1"
              htmlFor={`${fieldId}-payment`}
            >
              Lien de remboursement (facultatif)
            </label>
            <input
              id={`${fieldId}-payment`}
              type="url"
              placeholder="https://paypal.me/votre-pseudo"
              value={formData.paymentUrl || ""}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, paymentUrl: e.target.value }))
              }
              className="w-full border rounded-lg p-2 dark:bg-gray-700"
            />
            <p className="text-sm mt-2 text-gray-600 dark:text-gray-300">
              PayPal.Me, ou un lien Wero si votre application bancaire permet de
              le partager. Vérifiez sa validité avant Noël.
            </p>
          </div>
          <div>
            <label
              className="block font-medium mb-1"
              htmlFor={`${fieldId}-payment-date`}
            >
              Envoyer l’argent à partir du (facultatif)
            </label>
            <input
              id={`${fieldId}-payment-date`}
              type="date"
              value={formData.paymentDate || ""}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  paymentDate: e.target.value,
                }))
              }
              className="w-full border rounded-lg p-2 dark:bg-gray-700"
            />
            <p className="text-sm mt-2 text-gray-600 dark:text-gray-300">
              Indiquez quand vous souhaitez recevoir l’argent, par exemple à
              Noël. Vos proches peuvent déclarer leur participation dès
              maintenant et ajouter un rappel à leur calendrier.
            </p>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={`${fieldId}-name`}
            className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1"
          >
            Nom *
          </label>
          <input
            id={`${fieldId}-name`}
            type="text"
            required
            className="w-full px-2 py-1.5 text-base border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
            value={formData.name}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, name: e.target.value }))
            }
          />
        </div>
        <div>
          <label
            htmlFor={`${fieldId}-price`}
            className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1"
          >
            {formData.giftMode === "contribution"
              ? "Coût du cadeau déjà acheté *"
              : "Prix approximatif"}
          </label>
          <input
            id={`${fieldId}-price`}
            type="number"
            step="0.01"
            min={formData.giftMode === "contribution" ? "0.01" : "0"}
            required={formData.giftMode === "contribution"}
            className="w-full px-2 py-1.5 text-base border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
            value={formData.price || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                price: e.target.value ? parseFloat(e.target.value) : null,
              }))
            }
          />
        </div>
        <div>
          <label
            htmlFor={`${fieldId}-currency`}
            className="block text-base font-medium mb-1"
          >
            Devise
          </label>
          <select
            id={`${fieldId}-currency`}
            value={formData.currency || "EUR"}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, currency: e.target.value }))
            }
            className="border rounded p-2 dark:bg-gray-700"
          >
            <option value="EUR">Euro (€)</option>
            <option value="USD">Dollar US ($)</option>
            <option value="GBP">Livre sterling (£)</option>
            <option value="CHF">Franc suisse</option>
            <option value="CAD">Dollar canadien</option>
          </select>
          <p className="text-sm text-gray-500 mt-1">
            Un ordre de grandeur, à vérifier chez le marchand.
          </p>
        </div>
        <div className="md:col-span-2">
          <label
            htmlFor={`${fieldId}-description`}
            className="block text-base font-medium text-gray-700 dark:text-gray-300 mb-1"
          >
            Description
          </label>
          <textarea
            id={`${fieldId}-description`}
            rows={2}
            className="w-full px-2 py-1.5 text-base border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
            value={formData.description || ""}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
          />
        </div>
        <div className="md:col-span-2">
          <ItemImagesEditor
            value={itemImageUrls(formData)}
            onChange={(imageUrls) =>
              setFormData((prev) => ({
                ...prev,
                imageUrls,
                imageUrl: imageUrls[0] || "",
              }))
            }
            onUploadStateChange={setIsImageUploading}
          />
        </div>
        <div className="md:col-span-2">
          <PurchaseUrlFields
            purchaseUrls={formData.purchaseUrls || []}
            onChange={(urls) =>
              setFormData((prev) => ({ ...prev, purchaseUrls: urls }))
            }
          />
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-base border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={isImageUploading || isSubmitting || importing}
          className="px-4 py-2 text-base bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isImageUploading
            ? "Envoi de l’image…"
            : isSubmitting
              ? "Enregistrement…"
              : mode === "create"
                ? "Ajouter un cadeau"
                : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
