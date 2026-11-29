export function formatPrice(price: number | null, currency = "EUR") {
  if (price === null || !Number.isFinite(price)) return "";
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
    }).format(price);
  } catch {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(price);
  }
}

export function formatUsername(username: string) {
  const lowercase = username.toLocaleLowerCase("fr-FR");
  return lowercase.charAt(0).toLocaleUpperCase("fr-FR") + lowercase.slice(1);
}

export function withFrenchDe(name: string) {
  const trimmed = name.trim();
  return /^[aeiouyàâäæéèêëîïôöœùûüÿ]/i.test(trimmed)
    ? `d’${trimmed}`
    : `de ${trimmed}`;
}
