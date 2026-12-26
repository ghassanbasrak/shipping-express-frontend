import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { z } from "zod";

// Schema defaults must follow the current UI language, including nested/hidden fields.
z.setErrorMap((issue, context) => {
  if (!i18n.language?.startsWith("ar"))
    return { message: context.defaultError };
  switch (issue.code) {
    case "invalid_type":
      return {
        message:
          issue.received === "undefined"
            ? "هذا الحقل مطلوب."
            : "قيمة الحقل غير صحيحة.",
      };
    case "invalid_enum_value":
    case "invalid_union":
      return { message: "اختر قيمة صحيحة من الخيارات المتاحة." };
    case "invalid_string":
      return {
        message:
          issue.validation === "email"
            ? "البريد الإلكتروني غير صالح."
            : "صيغة هذا الحقل غير صحيحة.",
      };
    case "too_small":
      return {
        message:
          issue.type === "array"
            ? `اختر ${issue.minimum} عنصرًا على الأقل.`
            : issue.type === "number"
              ? `يجب أن تكون القيمة ${issue.inclusive ? "أكبر من أو تساوي" : "أكبر من"} ${issue.minimum}.`
              : `أدخل ${issue.minimum} محارف على الأقل.`,
      };
    case "too_big":
      return {
        message:
          issue.type === "number"
            ? `يجب ألا تتجاوز القيمة ${issue.maximum}.`
            : `الحد الأقصى هو ${issue.maximum} ${issue.type === "array" ? "عناصر" : "محارف"}.`,
      };
    case "not_multiple_of":
      return { message: "راجع عدد المنازل العشرية المسموح به." };
    case "not_finite":
      return { message: "أدخل رقمًا صالحًا." };
    default:
      return { message: "راجع قيمة هذا الحقل." };
  }
});

/**
 * resources is an object that contains all the translations for the different languages.
 */
const resources = {
  en: {
    translation: {
      "Welcome to React": "Welcome to React and react-i18next",
    },
  },
};

/**
 * i18n is initialized with the resources object and the language to use.
 * The keySeparator option is set to false because we do not use keys in form messages.welcome.
 * The interpolation option is set to false because we do not use interpolation in form messages.welcome.
 */
i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: localStorage.getItem("my-language") ?? "ar",

    keySeparator: false, // we do not use keys in form messages.welcome

    interpolation: {
      escapeValue: false, // react already safes from xss
    },
  });

export default i18n;
