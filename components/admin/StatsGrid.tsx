interface Stats {
  totalWishlists: number;
  publicWishlists: number;
  totalItems: number;
}

interface StatsGridProps {
  stats: Stats;
}

export default function StatsGrid({ stats }: StatsGridProps) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
      <a
        href="#mes-listes"
        className="bg-white dark:bg-gray-800 overflow-hidden shadow-sm rounded-lg border border-gray-200 dark:border-gray-700"
      >
        <div className="p-2 text-center sm:p-5 sm:text-left">
          <div className="flex items-center">
            <div className="hidden sm:block shrink-0 text-3xl">📋</div>
            <div className="sm:ml-4 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-base font-medium text-gray-500 dark:text-gray-400 truncate">
                  <span className="underline underline-offset-2 text-indigo-700 dark:text-indigo-300">
                    Mes listes
                  </span>
                </dt>
                <dd className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stats.totalWishlists}
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </a>

      <div className="bg-white dark:bg-gray-800 overflow-hidden shadow-sm rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-2 text-center sm:p-5 sm:text-left">
          <div className="flex items-center">
            <div className="hidden sm:block shrink-0 text-3xl">🌐</div>
            <div className="sm:ml-4 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-base font-medium text-gray-500 dark:text-gray-400 truncate">
                  Partagées
                </dt>
                <dd className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stats.publicWishlists}
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 overflow-hidden shadow-sm rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-2 text-center sm:p-5 sm:text-left">
          <div className="flex items-center">
            <div className="hidden sm:block shrink-0 text-3xl">🎁</div>
            <div className="sm:ml-4 w-0 flex-1">
              <dl>
                <dt className="text-xs sm:text-base font-medium text-gray-500 dark:text-gray-400 truncate">
                  Cadeaux
                </dt>
                <dd className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stats.totalItems}
                </dd>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
