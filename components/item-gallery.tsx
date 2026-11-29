"use client";
import { useRef, useState } from "react";

export default function ItemGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(images[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = images.includes(active) ? active : images[0];
  if (!selected) return null;
  const position = images.indexOf(selected) + 1;
  return (
    <div className="md:w-56 shrink-0 min-w-0 bg-white text-gray-800">
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Agrandir la photo ${position} de ${name}`}
        className="block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        <img
          src={selected}
          alt={`${name} — photo ${position}`}
          className="w-full h-56 object-contain p-4"
          loading="lazy"
        />
      </button>
      {images.length > 1 && (
        <div className="p-3 pt-0">
          <p className="text-sm mb-2">
            {position} / {images.length} photos
          </p>
          <div
            role="group"
            aria-label={`Photos de ${name}`}
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {images.map((url, index) => (
              <button
                type="button"
                key={url}
                aria-label={`Afficher la photo ${index + 1} de ${name}`}
                aria-pressed={url === selected}
                onClick={() => setActive(url)}
                className={`shrink-0 rounded border-2 p-1 ${url === selected ? "border-indigo-600" : "border-gray-200"}`}
              >
                <img
                  src={url}
                  alt=""
                  loading="lazy"
                  className="w-12 h-12 object-contain"
                />
              </button>
            ))}
          </div>
        </div>
      )}
      <dialog
        ref={dialog}
        className="fixed inset-0 m-auto w-[92vw] max-w-4xl max-h-[95vh] rounded-xl p-4 bg-white text-gray-900 backdrop:bg-black/70"
        aria-label={`Photos de ${name}`}
      >
        <div className="flex items-center justify-between gap-4 mb-3">
          <p className="font-medium">
            {name} · {position} / {images.length}
          </p>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="rounded-lg border px-3 py-2"
          >
            Fermer la photo
          </button>
        </div>
        <img
          src={selected}
          alt={`${name} — photo ${position} agrandie`}
          className="w-full max-h-[70vh] object-contain"
        />
        {images.length > 1 && (
          <div className="flex flex-wrap justify-center gap-3 mt-3">
            <button
              type="button"
              onClick={() =>
                setActive(
                  images[(position - 2 + images.length) % images.length],
                )
              }
              className="rounded-lg border px-3 py-2"
            >
              Précédente
            </button>
            <button
              type="button"
              onClick={() => setActive(images[position % images.length])}
              className="rounded-lg border px-3 py-2"
            >
              Suivante
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
