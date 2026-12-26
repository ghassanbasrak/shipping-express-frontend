import { z } from "zod";
import { TFunction } from "i18next";
import {
  optionalStringValidation,
  requiredEnumValidation,
  requiredStringValidation,
  requiredUrlValidation,
  nationalShortAddressValidation,
} from "src/app/main/utils/validations";
import { isDemoMode } from "src/app/demo/demoMode";
import { kycUserTypes, safeHttpUrl } from "../Utils";

// Real uploads are presigned http(s) URLs. The demo MediaInput keeps files as
// base64 data: URLs (no backend), so only demo builds may accept them on
// submit, and only the PDF/image types an upload can actually produce.
const demoUploadUrl =
  /^data:(?:application\/pdf|image\/(?:png|jpe?g|webp|gif));base64,/i;
const isAcceptableDocumentUrl = (url: string) =>
  Boolean(safeHttpUrl(url)) || (isDemoMode && demoUploadUrl.test(url));

export type KycForm = {
  userType: string;
  name?: string | null;
  crNumber?: string | null;
  crUrl?: string | null;
  taxNumber?: string | null;
  taxCertificateUrl?: string | null;
  identityUrl?: string | null;
  freelanceDocumentUrl?: string | null;
  ibanCertificateUrl?: string | null;
  nationalShortAddress?: string | null;
  notes?: string | null;
};

export const kycDefaultValues: KycForm = {
  userType: "",
  name: "",
  crNumber: "",
  crUrl: "",
  taxNumber: "",
  taxCertificateUrl: "",
  identityUrl: "",
  freelanceDocumentUrl: "",
  ibanCertificateUrl: "",
  nationalShortAddress: "",
  notes: "",
};

/** Required fields per account type; everything else is optional. */
export const kycRequiredFields: Record<string, (keyof KycForm)[]> = {
  individual: ["identityUrl"],
  company: ["crNumber", "crUrl", "taxNumber", "taxCertificateUrl"],
  smallStore: ["freelanceDocumentUrl"],
  other: ["notes"],
};
/** Fields shown/sent per account type. */
export const kycFieldsByType: Record<string, (keyof KycForm)[]> = {
  individual: ["name", "identityUrl", "notes"],
  company: [
    "name",
    "crNumber",
    "crUrl",
    "taxNumber",
    "taxCertificateUrl",
    "notes",
  ],
  smallStore: ["name", "freelanceDocumentUrl", "taxNumber", "notes"],
  other: ["name", "notes"],
};

export const kycSchema = (t: TFunction) =>
  z
    .object({
      // An unselected type ("") must read as "required", not as an enum error.
      userType: z.preprocess(
        (value) => (value === "" ? undefined : value),
        requiredEnumValidation({
          enumValues: Object.values(kycUserTypes),
          error: t("REQUIRED_FIELD"),
        }),
      ),
      name: optionalStringValidation(),
      crNumber: optionalStringValidation(),
      crUrl: optionalStringValidation(),
      taxNumber: optionalStringValidation(),
      taxCertificateUrl: optionalStringValidation(),
      identityUrl: optionalStringValidation(),
      freelanceDocumentUrl: optionalStringValidation(),
      ibanCertificateUrl: optionalStringValidation(),
      nationalShortAddress: nationalShortAddressValidation({ error: t("INVALID_SHORT_ADDRESS") }).optional().nullable(),
      notes: optionalStringValidation(),
    })
    .superRefine((values, ctx) => {
      if (
        values.ibanCertificateUrl &&
        !isAcceptableDocumentUrl(values.ibanCertificateUrl)
      )
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ibanCertificateUrl"],
          message: t("INVALID_DOCUMENT_URL"),
        });
      for (const field of kycRequiredFields[values.userType] || []) {
        const value = String(values[field] || "").trim();
        const check = field.endsWith("Url")
          ? requiredUrlValidation({
              error: t("REQUIRED_FIELD"),
              invalidError: t("REQUIRED_FIELD"),
            })
              .refine(isAcceptableDocumentUrl)
              .safeParse(value)
          : requiredStringValidation({ error: t("REQUIRED_FIELD") }).safeParse(
              value,
            );
        if (!check.success)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: t("REQUIRED_FIELD"),
          });
      }
    });

/**
 * Builds the POST body. Only fields the backend supports for the chosen account
 * type are sent, with the shared optional certificate and short address.
 */
export function toKycPayload(values: KycForm) {
  const payload: Record<string, string> = {
    type: "authorization",
    userType: values.userType,
  };
  for (const field of [
    ...(kycFieldsByType[values.userType] || []),
    "ibanCertificateUrl",
    "nationalShortAddress",
  ] as (keyof KycForm)[]) {
    const value = String(values[field] ?? "").trim();
    if (value)
      payload[field] =
        field === "nationalShortAddress" ? value.toUpperCase() : value;
  }
  return payload;
}
