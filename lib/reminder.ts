const escapeText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n|\r/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
export function paymentReminder(input: {
  date: string;
  itemName: string;
  amount: string;
  paymentUrl?: string | null;
  uid: string;
  now?: Date;
}) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    !Number.isFinite(Date.parse(input.date)) ||
    new Date(input.date).toISOString().slice(0, 10) !== input.date
  )
    throw new Error("Date invalide.");
  const day = input.date.replace(/-/g, "");
  const stamp = (input.now || new Date())
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const summary = `Envoyer ma participation pour ${input.itemName}`;
  const description = `Participation déclarée : ${input.amount}. Envoyer l’argent directement au propriétaire du cadeau. Le site n’effectue aucun paiement.${input.paymentUrl ? `\nLien de remboursement : ${input.paymentUrl}` : ""}`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wishlist Famille//Rappel//FR",
    "BEGIN:VEVENT",
    `UID:${escapeText(input.uid)}@wishlist-famille`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T090000`,
    `DTEND:${day}T091500`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:PT0M",
    `DESCRIPTION:${escapeText(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  // Fold on UTF-8 byte boundaries to keep calendar imports interoperable.
  return (
    lines
      .map((line) => {
        let current = "",
          size = 0;
        const folded: string[] = [];
        for (const char of line) {
          const length = new TextEncoder().encode(char).length;
          if (size + length > 74) {
            folded.push(current);
            current = " ";
            size = 1;
          }
          current += char;
          size += length;
        }
        folded.push(current);
        return folded.join("\r\n");
      })
      .join("\r\n") + "\r\n"
  );
}
