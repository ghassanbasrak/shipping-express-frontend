import { phoneNumberCountries } from "./Utils";

export const normalizePhoneDigits = (value: string) =>
  String(value || "")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0));

export const phoneDigits = (value: string) =>
  normalizePhoneDigits(value).replace(/\D/g, "");

export function nationalPhoneDigits(value: string, code: string) {
  let number = phoneDigits(value);
  if (code !== "+966") return number;
  if (normalizePhoneDigits(value).trim().startsWith("+966"))
    number = number.slice(3);
  else if (/^9660?5\d{8}$/.test(number)) number = number.slice(3);
  return number.replace(/^0(?=5)/, "");
}

/** Normalize Saudi local entry before the package applies its international mask. */
export function phoneInputValue(value: string, code: string) {
  const raw = normalizePhoneDigits(value);
  if (code !== "+966") return raw;
  if (/^\+966[\s-]*05/.test(raw)) return raw.replace(/^(\+966[\s-]*)0/, "$1");
  if (!raw.trim().startsWith("+") && phoneDigits(raw))
    return `+966${nationalPhoneDigits(raw, code)}`;
  return raw;
}

/** Country changes must never apply a length mask or discard national digits. */
export function splitPhoneValue(value = "", fallback = "+966") {
  value = normalizePhoneDigits(value).trim();
  if (!value.startsWith("+"))
    return { code: fallback, number: nationalPhoneDigits(value, fallback) };
  const separator = value.indexOf("-");
  if (separator > 0)
    return {
      code: value.slice(0, separator),
      number: nationalPhoneDigits(
        value.slice(separator + 1),
        value.slice(0, separator),
      ),
    };
  const digits = `+${phoneDigits(value)}`;
  const code = [...new Set(phoneNumberCountries.map((country) => country.code))]
    .sort((a, b) => b.length - a.length)
    .find((candidate) => digits.startsWith(candidate));
  return code
    ? { code, number: nationalPhoneDigits(digits.slice(code.length), code) }
    : { code: fallback, number: phoneDigits(value) };
}

export const joinPhoneValue = (
  code: string,
  number: string,
  serialized: boolean,
) => `${code}${serialized && code ? "-" : ""}${phoneDigits(number)}`;
