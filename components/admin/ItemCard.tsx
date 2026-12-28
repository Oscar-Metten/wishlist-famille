import { itemImageUrls } from "@/lib/item-images";
import { formatPrice } from "@/lib/format";
import { type Item } from "@/lib/api";

interface ItemCardProps {
  item: Item;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}

export default function ItemCard({
  item,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}: ItemCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="grid grid-cols-2 sm:flex items-stretch">
        {/* Arrow buttons on the left */}
        <div className="flex min-h-11 sm:flex-col sm:w-12 border-r border-gray-200 dark:border-gray-700">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp();
            }}
            disabled={isFirst}
            className="min-h-11 flex-1 flex items-center justify-center text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors border-b border-gray-200 dark:border-gray-700 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            title="Monter"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 15l7-7 7 7"
              />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown();
            }}
            disabled={isLast}
            className="min-h-11 flex-1 flex items-center justify-center text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            title="Descendre"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>
        </div>
        <div className="max-sm:order-first col-span-2 min-w-0 wrap-anywhere flex-1 p-3 sm:p-4 flex gap-3">
          {/* Photo on Left */}
          {item.imageUrl && (
            <img
              src={item.imageUrl}
              alt={item.name}
              className="w-16 h-16 object-cover rounded border border-gray-200 dark:border-gray-600 flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <h5 className="text-base font-semibold text-gray-900 dark:text-white">
              {item.name}
            </h5>
            {itemImageUrls(item).length > 1 && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                {itemImageUrls(item).length} photos
              </p>
            )}
            {item.description && (
              <p className="text-base text-gray-600 dark:text-gray-400 mt-1">
                {item.description}
              </p>
            )}
            {item.giftMode === "contribution" && (
              <p className="mt-2 text-sm text-indigo-700 dark:text-indigo-300">
                {formatPrice(
                  (item.contributionTotalCents || 0) / 100,
                  item.currency,
                )}{" "}
                de participations déclarées
                {" · "}
                {formatPrice(
                  Math.max(
                    0,
                    (item.price || 0) -
                      (item.contributionTotalCents || 0) / 100,
                  ),
                  item.currency,
                )}{" "}
                restants
              </p>
            )}
            {item.price !== null && (
              <p className="text-base text-gray-500 dark:text-gray-400 mt-1">
                {item.giftMode === "contribution"
                  ? "Déjà acheté : "
                  : "Environ "}
                {formatPrice(item.price, item.currency)}
              </p>
            )}
          </div>
        </div>
        <div className="flex min-h-11 sm:flex-col sm:w-16 sm:border-l border-gray-200 dark:border-gray-700">
          <button
            onClick={onEdit}
            className="min-h-11 flex-1 flex items-center justify-center text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors border-b border-gray-200 dark:border-gray-700 cursor-pointer"
            title="Modifier le cadeau"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>
          <button
            onClick={onDelete}
            className="min-h-11 flex-1 flex items-center justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors cursor-pointer"
            title="Supprimer le cadeau"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
