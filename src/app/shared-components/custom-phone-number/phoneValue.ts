import { phoneNumberCountries } from "./Utils";

export const normalizePhoneDigits = (value: string) =>
  String(value || "")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0));

export const phoneDigits = (value: string) =>
  normalizePhoneDigits(value).replace(/\D/g, "");

/** Country changes must never apply a length mask or discard national digits. */
export function splitPhoneValue(value = "", fallback = "+966") {
  if (!value.startsWith("+"))
    return { code: fallback, number: phoneDigits(value) };
  const separator = value.indexOf("-");
  if (separator > 0)
    return {
      code: value.slice(0, separator),
      number: phoneDigits(value.slice(separator + 1)),
    };
  const digits = `+${phoneDigits(value)}`;
  const code = [...new Set(phoneNumberCountries.map((country) => country.code))]
    .sort((a, b) => b.length - a.length)
    .find((candidate) => digits.startsWith(candidate));
  return code
    ? { code, number: digits.slice(code.length) }
    : { code: fallback, number: phoneDigits(value) };
}

export const joinPhoneValue = (
  code: string,
  number: string,
  serialized: boolean,
) => `${code}${serialized && code ? "-" : ""}${phoneDigits(number)}`;
