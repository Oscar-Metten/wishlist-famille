"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatUsername, withFrenchDe } from "@/lib/format";
import {
  wishlistsApi,
  settingsApi,
  type Wishlist,
  type Settings,
} from "@/lib/api";
import Header from "@/components/header";
import Footer from "@/components/footer";
import PasswordLockGuard from "@/components/password-lock-guard";
import ShareButton from "@/components/share-button";

export default function Home() {
  const [wishlists, setWishlists] = useState<Wishlist[]>([]);
  const [birthdayMode, setBirthdayMode] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [settings, setSettings] = useState<Settings>({
    siteTitle: "Les envies de la famille",
    homepageSubtext: "Des idées pour faire plaisir à chacun.",
  });

  useEffect(() => {
    settingsApi.getSettings().then(setSettings).catch(console.error);
    wishlistsApi
      .getHomepage()
      .then((data) => {
        setWishlists(data.wishlists);
        setBirthdayMode(data.birthdayMode);
      })
      .catch(() => setFailed(true))
      .finally(() => setIsLoading(false));
  }, []);

  const people = new Map(
    wishlists.map((w) => [
      w.ownerUsername,
      w.ownerDisplayName || formatUsername(w.ownerUsername || ""),
    ]),
  );
  const names = new Intl.ListFormat("fr").format(
    [...people.values()].filter(Boolean),
  );
  const title = birthdayMode
    ? names
      ? `Joyeux anniversaire, ${names} !`
      : "Joyeux anniversaire !"
    : settings.siteTitle;

  return (
    <PasswordLockGuard>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <Header
          birthday={birthdayMode}
          title={title}
          subtitle={
            birthdayMode ? settings.siteTitle : settings.homepageSubtext
          }
          actions={
            <ShareButton
              title={title}
              text={
                birthdayMode
                  ? "Voici les idées cadeaux pour l’anniversaire !"
                  : "Voici les listes d’idées cadeaux."
              }
            />
          }
        />

        <main className="max-w-4xl mx-auto py-5 sm:py-10 sm:px-6 lg:px-8">
          <div className="px-4 sm:px-0">
            {isLoading ? (
              <div className="text-center py-12">
                <p className="text-gray-600 dark:text-gray-400">Chargement…</p>
              </div>
            ) : failed ? (
              <p className="text-center" role="alert">
                Impossible de charger les listes.{" "}
                <button
                  onClick={() => location.reload()}
                  className="underline min-h-11"
                >
                  Réessayer
                </button>
              </p>
            ) : wishlists.length === 0 ? (
              <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-lg shadow">
                <p className="text-gray-500 dark:text-gray-400">
                  {birthdayMode
                    ? "Aucune liste partagée pour cet anniversaire pour le moment."
                    : "Les premières listes de la famille arriveront bientôt."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:gap-5">
                {wishlists.map((wishlist) => (
                  <Link
                    key={wishlist.id}
                    href={`/${wishlist.slug}`}
                    className="bg-white dark:bg-gray-800 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-100 dark:border-gray-700 overflow-hidden"
                  >
                    <div className="flex items-center">
                      {wishlist.imageUrl && (
                        <div className="w-20 sm:w-44 shrink-0 pl-3 sm:pl-4">
                          <img
                            src={wishlist.imageUrl}
                            alt=""
                            loading="lazy"
                            className="w-full aspect-square sm:aspect-video rounded-lg object-cover"
                          />
                        </div>
                      )}
                      <div className="p-4 sm:p-6 flex-1 min-w-0 wrap-anywhere">
                        <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                          {wishlist.ownerDisplayName
                            ? `Liste ${withFrenchDe(wishlist.ownerDisplayName)}`
                            : wishlist.ownerUsername
                              ? `Liste ${withFrenchDe(formatUsername(wishlist.ownerUsername))}`
                              : "Liste de la famille"}
                        </p>
                        <h2 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white">
                          {wishlist.name}
                        </h2>
                        {wishlist.description && (
                          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 mt-1 line-clamp-3">
                            {wishlist.description}
                          </p>
                        )}
                      </div>
                      <svg
                        aria-hidden="true"
                        className="size-5 shrink-0 mr-4 text-indigo-500"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </main>

        <Footer />
      </div>
    </PasswordLockGuard>
  );
}
