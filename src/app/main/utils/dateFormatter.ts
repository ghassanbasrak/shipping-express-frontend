export const APP_TIME_ZONE = "Asia/Riyadh";

/** Use Gregorian dates even when the interface language is Arabic. */
export const appDateLocale = (language = "en") =>
  `${language.split("-")[0]}-u-ca-gregory-nu-latn`;

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Display only: never use this formatter to construct API dates or filter bounds. */
export default function formatDate(
  value?: string | number | Date | null,
  { withTime = false, placeholder = "—" } = {},
) {
  if (value == null || value === "") return placeholder;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return placeholder;
  const parts = dateTimeFormatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value;
  return `${part("day")}/${part("month")}/${part("year")}${withTime ? ` ${part("hour")}:${part("minute")}` : ""}`;
}
