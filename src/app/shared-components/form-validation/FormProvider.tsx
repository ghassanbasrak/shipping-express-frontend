import { isValidElement, useCallback, useEffect, useId, useRef } from "react";
import {
  FieldErrors,
  FieldValues,
  FormProvider as HookFormProvider,
  FormProviderProps,
  useFormContext,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useAppDispatch } from "app/store/hooks";
import {
  hideMessage,
  selectFuseMessageOptions,
  showMessage,
} from "@fuse/core/FuseMessage/fuseMessageSlice";
import { localizeErrorText } from "src/app/main/utils/apiErrorMessage";

const labels: Record<string, [string, string]> = {
  name: ["الاسم", "Name"],
  ar: ["العربية", "Arabic"],
  en: ["الإنجليزية", "English"],
  firstName: ["الاسم الأول", "First name"],
  lastName: ["اسم العائلة", "Last name"],
  email: ["البريد الإلكتروني", "Email"],
  phone: ["رقم الهاتف", "Phone"],
  phoneCountry: ["مفتاح الدولة", "Dial code"],
  countryId: ["الدولة", "Country"],
  stateId: ["المنطقة", "Region"],
  cityId: ["المدينة", "City"],
  address: ["العنوان", "Address"],
  street: ["الشارع", "Street"],
  nationalAddress: ["العنوان الوطني", "National address"],
  zipCode: ["الرمز البريدي", "ZIP code"],
  products: ["المنتجات", "Products"],
  warehouseItems: ["منتجات الشحنة", "Shipment products"],
  productId: ["المنتج", "Product"],
  warehouseProductId: ["المنتج المخزن", "Stored product"],
  warehouseId: ["المستودع", "Warehouse"],
  pickup: ["عنوان الاستلام", "Pickup"],
  quantity: ["الكمية", "Quantity"],
  unitPrice: ["سعر الوحدة", "Unit price"],
  storageTypes: ["أنواع التخزين", "Storage types"],
  storageType: ["نوع التخزين", "Storage type"],
  planId: ["الباقة", "Plan"],
  operation: ["العملية", "Operation"],
  userId: ["الحساب", "Account"],
  amount: ["المبلغ", "Amount"],
  price: ["السعر", "Price"],
  discountPrice: ["سعر الخصم", "Discount price"],
  prices: ["الأسعار", "Prices"],
  localPrice: ["سعر الشحن المحلي", "Local shipping price"],
  codPrice: ["مبلغ الدفع عند الاستلام", "COD amount"],
  bank: ["البنك", "Bank"],
  reference: ["المرجع", "Reference"],
  transactionReference: ["مرجع المعاملة", "Transaction reference"],
  imageUrl: ["الصورة", "Image"],
  receipt: ["الإيصال", "Receipt"],
  receiptUrl: ["الإيصال", "Receipt"],
  image: ["الصورة", "Image"],
  password: ["كلمة المرور", "Password"],
  passwordConfirm: ["تأكيد كلمة المرور", "Confirm password"],
  title: ["العنوان", "Title"],
  content: ["المحتوى", "Content"],
  description: ["الوصف", "Description"],
  notes: ["الملاحظات", "Notes"],
  featuresText: ["المميزات", "Features"],
  localProfit: ["ربح الشحن المحلي", "Local profit"],
  codProfit: ["ربح التحصيل", "COD profit"],
  features: ["المزايا", "Features"],
  permissions: ["الصلاحيات", "Permissions"],
  scopes: ["نطاقات الصلاحية", "Scopes"],
  weight: ["الوزن", "Weight"],
  receivers: ["المستلمون", "Receivers"],
  fullName: ["الاسم الكامل", "Full name"],
  receiverPhone: ["هاتف المستلم", "Receiver phone"],
  receiverCityId: ["مدينة المستلم", "Receiver city"],
  receiverCountryId: ["دولة المستلم", "Receiver country"],
  receiverStateId: ["منطقة المستلم", "Receiver region"],
  receiverFullName: ["اسم المستلم", "Receiver name"],
  senderFullName: ["اسم المرسل", "Sender name"],
  senderPhone: ["هاتف المرسل", "Sender phone"],
  senderCountryId: ["دولة المرسل", "Sender country"],
  senderStateId: ["منطقة المرسل", "Sender region"],
  senderCityId: ["مدينة المرسل", "Sender city"],
  senderStreet: ["عنوان المرسل", "Sender address"],
  senderNationalAddress: ["العنوان الوطني للمرسل", "Sender national address"],
  type: ["النوع", "Type"],
  status: ["الحالة", "Status"],
  value: ["القيمة", "Value"],
  code: ["الرمز", "Code"],
  shippingCompanyId: ["شركة الشحن", "Carrier"],
  duration: ["المدة", "Duration"],
  durationDays: ["المدة بالأيام", "Duration in days"],
  maxUsageCount: ["الحد الأقصى للاستخدام", "Maximum uses"],
  taxNumber: ["الرقم الضريبي", "Tax number"],
};

export function flattenFormErrors(
  errors: FieldErrors,
  path: string[] = [],
): { path: string[]; message: string }[] {
  if (!errors || typeof errors !== "object") return [];
  const result: { path: string[]; message: string }[] = [];
  if (typeof errors.message === "string")
    result.push({ path, message: errors.message });
  for (const [key, value] of Object.entries(errors)) {
    if (["message", "type", "types", "ref"].includes(key)) continue;
    if (value && typeof value === "object")
      result.push(...flattenFormErrors(value as FieldErrors, [...path, key]));
  }
  return result;
}

function ValidationFeedback() {
  const {
    formState: { errors, submitCount, isSubmitting },
  } = useFormContext();
  const { t, i18n } = useTranslation("public");
  const dispatch = useAppDispatch();
  const owner = useId();
  const clearFeedback = useCallback(() => {
    dispatch((send, getState) => {
      const message = selectFuseMessageOptions(getState()).message;
      if (
        isValidElement<{ "data-form-validation": string }>(message) &&
        message.props["data-form-validation"] === owner
      )
        send(hideMessage());
    });
  }, [dispatch, owner]);
  useEffect(() => () => clearFeedback(), [clearFeedback]);
  const shown = useRef(0);
  useEffect(() => {
    if (!submitCount) {
      shown.current = 0;
      clearFeedback();
      return;
    }
    if (isSubmitting) {
      clearFeedback();
      return;
    }
    if (shown.current === submitCount) return;
    shown.current = submitCount;
    const issues = flattenFormErrors(errors);
    if (!issues.length) {
      clearFeedback();
      return;
    }
    const arabic = i18n.language.startsWith("ar");
    const label = (part: string) => {
      if (/^\d+$/.test(part)) return String(Number(part) + 1);
      if (part === "root") return "";
      if (labels[part]) return labels[part][arabic ? 0 : 1];
      const key = part.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
      // Existing feature labels take precedence over a generic unnamed-field fallback.
      for (const namespace of [
        "storageApp",
        "shipmentsApp",
        "merchantsApp",
        "applicationsApp",
        "couponsApp",
        "public",
      ]) {
        if (i18n.exists(key, { ns: namespace }))
          return String(i18n.t(key, { ns: namespace }));
      }
      return arabic ? "بيانات الحقل" : part;
    };
    dispatch(
      showMessage({
        variant: "error",
        autoHideDuration: null,
        message: (
          <div
            data-form-validation={owner}
            dir={arabic ? "rtl" : "ltr"}
            className="max-w-full"
          >
            <strong>
              {arabic
                ? "تعذّر الإرسال. راجع الحقول التالية، بما فيها الحقول في التبويبات الأخرى:"
                : "Cannot submit. Review these fields, including fields in other tabs:"}
            </strong>
            <ul className="mt-12 px-20 list-disc max-h-256 overflow-auto">
              {issues.map((issue, index) => (
                <li key={index}>
                  {issue.path.map(label).filter(Boolean).join(" / ")}:{" "}
                  {localizeErrorText(issue.message, t("REQUIRED_FIELD"))}
                </li>
              ))}
            </ul>
          </div>
        ),
      }),
    );
  }, [
    submitCount,
    isSubmitting,
    errors,
    dispatch,
    i18n,
    t,
    clearFeedback,
    owner,
  ]);
  return null;
}

/** Shared invalid-submit feedback, including errors in inactive tabs and field arrays. */
export function FormProvider<T extends FieldValues>(
  props: FormProviderProps<T>,
) {
  return (
    <HookFormProvider {...props}>
      <ValidationFeedback />
      {props.children}
    </HookFormProvider>
  );
}
