import i18n from "../../../i18n";

export const fmt = (number: number) =>
  new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(number);
