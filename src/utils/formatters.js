export function formatNumber(value, language) {
  const localeMap = {
    en: 'en-US',
    vi: 'vi-VN',
    zh: 'zh-CN'
  };
  return new Intl.NumberFormat(localeMap[language] || 'en-US').format(value);
}

export function formatDateTime(value, language) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.valueOf())) return "–";
  return new Intl.DateTimeFormat(language, {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}
