/** Localized values may contain database metadata; only language tags are editable. */
export function isLanguageCode(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value)
  )
    return false;
  try {
    new Intl.DateTimeFormat(value);
    return true;
  } catch {
    return false;
  }
}

export function editableLocaleValues<T extends object>(value?: T | null): T {
  return Object.fromEntries(
    Object.entries(value || {}).filter(([key]) => isLanguageCode(key)),
  ) as T;
}
