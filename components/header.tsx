"use client";

import { useAuth } from "@/lib/auth-context";

interface HeaderProps {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  actions?: React.ReactNode;
  birthday?: boolean;
  maxWidth?: "max-w-5xl" | "max-w-7xl";
}

export default function Header({
  title,
  subtitle,
  imageUrl,
  actions,
  birthday,
  maxWidth = "max-w-7xl",
}: HeaderProps) {
  const { isAuthenticated } = useAuth();

  return (
    <header>
      {isAuthenticated && (
        <p className="bg-yellow-50 dark:bg-yellow-900 border-b border-yellow-200 dark:border-yellow-800 px-4 py-2 text-center text-sm text-yellow-800 dark:text-yellow-200">
          Les réservations de vos cadeaux sont masquées quand vous êtes
          connecté.
        </p>
      )}
      <div
        className={
          birthday
            ? "bg-linear-to-br from-amber-50 via-rose-50 to-indigo-100 dark:from-gray-800 dark:via-purple-950 dark:to-indigo-950"
            : "bg-white dark:bg-gray-800 shadow-sm"
        }
      >
        <div
          className={`${maxWidth} mx-auto py-6 px-4 sm:py-12 sm:px-6 lg:px-8 flex items-center gap-4 sm:gap-8`}
        >
          {imageUrl && (
            <img
              src={imageUrl}
              alt=""
              className="size-20 sm:size-40 object-cover rounded-xl shrink-0"
            />
          )}
          <div
            className={`min-w-0 flex-1 wrap-anywhere ${imageUrl ? "text-left" : "text-center"}`}
          >
            {birthday && (
              <svg
                aria-hidden="true"
                className="mx-auto mb-2 h-14 sm:h-20"
                viewBox="0 0 120 64"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path
                  d="M17 25l4 4m75-11 3-5M91 46l6 1M30 11l-2-4"
                  stroke="#f59e0b"
                  strokeWidth="4"
                />
                <path
                  d="M12 43l6-2m85-9 5-2"
                  stroke="#818cf8"
                  strokeWidth="4"
                />
                <path
                  d="M48 13v13m12-16v16m12-13v13"
                  stroke="#7c3aed"
                  strokeWidth="5"
                />
                <path
                  d="M48 6V5m12-2V2m12 4V5"
                  stroke="#fb923c"
                  strokeWidth="4"
                />
                <rect
                  x="34"
                  y="24"
                  width="52"
                  height="32"
                  rx="6"
                  fill="#fb7185"
                />
                <path d="M34 44h52" stroke="#fef3c7" strokeWidth="5" />
                <path
                  d="M34 32q0-9 8-9h36q8 0 8 9v1a6.5 6.5 0 0 1-13 0 6.5 6.5 0 0 1-13 0 6.5 6.5 0 0 1-13 0 6.5 6.5 0 0 1-13 0Z"
                  fill="#fdf2f8"
                  stroke="#f472b6"
                  strokeWidth="2"
                />
                <path d="M29 57h62" stroke="#6366f1" strokeWidth="5" />
              </svg>
            )}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-gray-900 dark:text-white text-balance">
              {title}
            </h1>
            {subtitle && (
              <p
                className={`mt-2 text-base sm:text-xl text-gray-600 dark:text-gray-300 ${imageUrl ? "" : "max-w-3xl mx-auto"}`}
              >
                {subtitle}
              </p>
            )}
            {actions && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3 max-sm:[&>*]:text-sm max-sm:[&>*]:px-2.5">
                {actions}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
