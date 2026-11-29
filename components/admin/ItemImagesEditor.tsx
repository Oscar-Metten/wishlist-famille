"use client";
import { useId, useState } from "react";
import { MAX_ITEM_PHOTOS } from "@/lib/item-images";

export default function ItemImagesEditor({
  value,
  onChange,
  onUploadStateChange,
}: {
  value: string[];
  onChange: (urls: string[]) => void;
  onUploadStateChange: (busy: boolean) => void;
}) {
  const id = useId();
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const addLinks = () => {
    setError("");
    try {
      const incoming = links
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!incoming.length) throw new Error("Collez au moins un lien d’image.");
      for (const link of incoming) {
        const url = new URL(link);
        if (
          !["https:", "http:"].includes(url.protocol) ||
          url.username ||
          url.password
        )
          throw new Error(
            "Utilisez des liens d’images HTTP ou HTTPS sans identifiants.",
          );
      }
      const combined = [...new Set([...value, ...incoming])];
      if (combined.length > MAX_ITEM_PHOTOS)
        throw new Error(`Maximum ${MAX_ITEM_PHOTOS} photos par cadeau.`);
      onChange(combined);
      setLinks("");
    } catch (e) {
      setError((e as Error).message || "Lien d’image invalide.");
    }
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    setError("");
    setProgress("");
    if (value.length + files.length > MAX_ITEM_PHOTOS) {
      setError(
        `Maximum ${MAX_ITEM_PHOTOS} photos par cadeau. Sélectionnez moins de fichiers.`,
      );
      return;
    }
    const selected = Array.from(files);
    if (
      selected.some(
        (f) =>
          f.size > 5 * 1024 * 1024 ||
          !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
            f.type,
          ),
      )
    ) {
      setError(
        "Choisissez des images JPEG, PNG, WebP ou GIF de 5 Mo maximum chacune.",
      );
      return;
    }
    setBusy(true);
    onUploadStateChange(true);
    const combined = [...value];
    let succeeded = 0;
    const failed: string[] = [];
    try {
      for (let i = 0; i < selected.length; i++) {
        setProgress(`Envoi de la photo ${i + 1} sur ${selected.length}…`);
        const form = new FormData();
        form.set("type", "item");
        form.set("file", selected[i]);
        try {
          const response = await fetch("/uploads", {
            method: "POST",
            credentials: "include",
            body: form,
          });
          const data = await response.json();
          if (!response.ok || typeof data.url !== "string")
            throw new Error(data.error || "Envoi impossible.");
          combined.push(data.url);
          onChange([...combined]);
          succeeded++;
        } catch (e) {
          failed.push(
            `${selected[i].name} : ${(e as Error).message || "Envoi impossible."}`,
          );
        }
      }
      setProgress(
        `${succeeded} photo${succeeded > 1 ? "s" : ""} ajoutée${succeeded > 1 ? "s" : ""}. Enregistrez le cadeau pour les conserver.`,
      );
      if (failed.length) setError(failed.join("\n"));
    } finally {
      setBusy(false);
      onUploadStateChange(false);
    }
  };
  return (
    <fieldset className="space-y-3" disabled={busy}>
      <legend className="font-medium mb-2">Photos du cadeau</legend>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Jusqu’à {MAX_ITEM_PHOTOS} photos pour montrer le produit, des variantes
        ou un style. La première est la photo principale.
      </p>
      {!!value.length && (
        <ol className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {value.map((url, index) => (
            <li
              key={url}
              className="border rounded-lg p-2 dark:border-gray-600"
            >
              <img
                src={url}
                alt={`Photo ${index + 1} du cadeau`}
                className="h-28 w-full object-contain rounded bg-white"
              />
              <p className="text-sm mt-2">
                {index === 0 ? "Photo principale" : `Photo ${index + 1}`}
              </p>
              <div className="flex flex-wrap gap-2 mt-2 text-sm">
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange([url, ...value.filter((_, i) => i !== index)])
                    }
                    className="underline"
                  >
                    Mettre en premier
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  className="underline text-red-700 dark:text-red-300"
                  aria-label={`Retirer la photo ${index + 1}`}
                >
                  Retirer
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {value.length < MAX_ITEM_PHOTOS && (
        <>
          <label htmlFor={`${id}-links`} className="block font-medium">
            Ajouter des liens d’images
          </label>
          <textarea
            id={`${id}-links`}
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            rows={3}
            placeholder="https://exemple.com/photo.jpg (un lien par ligne)"
            className="w-full border rounded-lg p-2 dark:bg-gray-700"
          />
          <button
            type="button"
            disabled={!links.trim()}
            onClick={addLinks}
            className="px-3 py-2 rounded-lg border border-indigo-400 disabled:opacity-50"
          >
            Ajouter les liens
          </button>
          <label htmlFor={`${id}-files`} className="block font-medium">
            Importer des photos
          </label>
          <input
            id={`${id}-files`}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = "";
            }}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:p-2"
          />
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Sélectionnez plusieurs fichiers en une fois. 5 Mo maximum par photo.
          </p>
        </>
      )}
      <p role="status" className="text-sm">
        {progress}
      </p>
      {error && (
        <p
          role="alert"
          className="text-sm whitespace-pre-line text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
