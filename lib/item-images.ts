export const MAX_ITEM_PHOTOS = 10;

/** Read older single-photo gifts without rewriting existing data. */
export function itemImageUrls(item: {
  imageUrl?: string | null;
  imageUrls?: string[] | null;
}) {
  const urls = item.imageUrls?.length
    ? item.imageUrls
    : item.imageUrl
      ? [item.imageUrl]
      : [];
  return [...new Set(urls)];
}
