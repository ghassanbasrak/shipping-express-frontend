import i18n from "i18next";

const messages: Record<string, string> = {
  "Cancellation reason is required": "أدخل سبب إلغاء الشحنة قبل إرسال الطلب.",
  "Cancellation decisions must be approved or rejected":
    "اختر الموافقة أو الرفض لطلب الإلغاء.",
  "Only pending cancellation requests can be reviewed":
    "يمكن مراجعة طلبات الإلغاء المعلقة فقط. حدّث القائمة.",
  "Shipment changed; refresh before requesting cancellation":
    "تغيرت حالة الشحنة. حدّث بياناتها قبل إرسال طلب الإلغاء.",
  "Bank name, transfer reference and receipt are required to approve a COD withdrawal":
    "اختر البنك وأدخل مرجع التحويل وأرفق إيصال الحوالة قبل الموافقة على السحب.",
  "Could not restore the shipment inventory; retry cancellation after checking the product":
    "تعذرت إعادة منتجات الشحنة للمخزون. راجع المنتج ثم أعد محاولة الإلغاء.",
  "An identical contact already exists for this account":
    "جهة الاتصال هذه موجودة بالفعل في حسابك. اخترها من الجهات المحفوظة أو عدّلها بدلاً من إضافتها مرة أخرى.",
  "National short address must contain four letters and four digits":
    "أدخل العنوان الوطني المختصر بصيغة 4 أحرف إنجليزية ثم 4 أرقام، مثل RAGI2929.",
  "National short address fields do not match":
    "العنوان الوطني المختصر لا يطابق الرمز الموجود ضمن عنوان الشارع. صحح العنوان ثم أعد المحاولة.",
  "Waybill assets could not be loaded in time. Please try again.":
    "تأخر تحميل شعار البوليصة أو خطوطها. أعد المحاولة، وإذا تكرر الخطأ فتواصل مع الدعم.",
  "Waybill rendering timed out. Please try again.":
    "تأخر إنشاء البوليصة على الخادم. أعد المحاولة، وإذا تكرر الخطأ فتواصل مع الدعم.",
  "Shipping company logo could not be loaded":
    "تعذر تحميل شعار شركة الشحن. يرجى التحقق من رابط الشعار والمحاولة مجدداً.",
  "Shipping company logo is missing": "أضف شعار شركة الشحن قبل طباعة البوليصة.",
  "Upload the shipping company logo using the media uploader":
    "رابط شعار شركة الشحن غير مدعوم. أعد رفع الشعار من إعدادات شركة الشحن.",
  "Shipment address details are unavailable":
    "بيانات عنوان الشحنة غير متوفرة لطباعة البوليصة.",
  "Shipment COD amount is unavailable":
    "مبلغ التحصيل غير متوفر. راجع بيانات الشحنة قبل الطباعة.",
  "Shipment tracking number cannot be printed as a barcode":
    "تعذر طباعة رقم التتبع كرمز شريطي. راجع رقم التتبع المسجل.",
  "You already have a pending KYC request":
    "لديك طلب تحقق من الهوية قيد المراجعة بالفعل.",
  "Your KYC is already approved": "تم اعتماد التحقق من هويتك بالفعل.",
  "Only pending KYC requests can be reviewed":
    "يمكن مراجعة طلبات التحقق المعلقة فقط. حدّث القائمة.",
  "Only merchants can submit KYC requests": "تقديم طلب التحقق متاح للتجار فقط.",
  "KYC approval is required before withdrawing COD funds":
    "يجب اعتماد التحقق من هوية التاجر قبل سحب مستحقات الدفع عند الاستلام.",
  "Reason does not match transaction type":
    "سبب تعديل الرصيد غير متوافق مع نوع العملية.",
  "Adjustment reason does not match transaction direction":
    "سبب التعديل غير متوافق مع الإيداع أو السحب المحدد.",
  "Unsupported balance adjustment reason": "سبب تعديل الرصيد المحدد غير مدعوم.",
  "Notes are required for other adjustments":
    "أدخل ملاحظات توضح سبب تعديل الرصيد.",
  "Amount must be positive with at most two decimal places":
    "أدخل مبلغًا أكبر من صفر وبمنزلتين عشريتين كحد أقصى.",
  "You do not have enough balance to withdraw":
    "رصيدك المتاح لا يكفي لطلب السحب.",
  "You have a pending affiliate withdrawal request":
    "لديك طلب سحب أرباح معلّق. انتظر مراجعته قبل تقديم طلب جديد.",
  "You are not an affiliate": "هذه العملية متاحة لحسابات المسوّقين فقط.",
  "Invalid affiliate code": "رمز الإحالة غير صحيح.",
  "Phone already in use": "رقم الهاتف مستخدم في حساب آخر.",
  "Email already in use": "البريد الإلكتروني مستخدم في حساب آخر.",
  "A user with this phone number already exists":
    "رقم الهاتف مستخدم في حساب آخر.",
  "A user with this email already exists":
    "البريد الإلكتروني مستخدم في حساب آخر.",
  "This account is unavailable": "هذا الحساب غير متاح. تواصل مع الدعم.",
  "An active storage subscription is required":
    "يلزم اشتراك تخزين نشط لإتمام هذه العملية.",
  "The subscribed storage plan is unavailable":
    "باقة التخزين المشترك بها غير متاحة حاليًا.",
  "A received supply request cannot be changed":
    "لا يمكن تعديل طلب توريد تم استلامه.",
  "A rejected supply request cannot be changed":
    "لا يمكن تعديل طلب توريد مرفوض.",
  "A supply request must be approved before it can be received":
    "يجب الموافقة على طلب التوريد قبل تأكيد استلامه.",
  "Warehouse no longer supports this storage type":
    "المستودع لم يعد يدعم نوع التخزين المحدد.",
  "Could not receive product":
    "تعذّر استلام المنتج. حدّث المخزون وراجع الطلب قبل المحاولة مجددًا.",
  "Shipment has no tracking number yet": "لم يصدر رقم تتبع لهذه الشحنة بعد.",
  "Shipment label is not available yet": "بوليصة هذه الشحنة غير متاحة بعد.",
  "The shipment cannot be canceled after it has been delivered":
    "لا يمكن إلغاء شحنة تم تسليمها.",
  "The shipment cannot be canceled after it has been returned":
    "لا يمكن إلغاء شحنة تم إرجاعها.",
  "The shipment is already canceled": "هذه الشحنة ملغاة بالفعل.",
  "A cancellation request has already been submitted for this shipment":
    "يوجد طلب إلغاء سابق لهذه الشحنة.",
  "Every selected COD shipment must belong to your account":
    "يجب أن تكون كل شحنات التحصيل المحددة تابعة لحسابك.",
  "Every selected COD amount must be available and not reserved already":
    "بعض مبالغ التحصيل غير متاحة أو محجوزة في عملية أخرى. حدّث المستحقات.",
  "All selected shipments must have available COD funds":
    "يجب أن يتوفر رصيد تحصيل قابل للسحب لكل شحنة محددة.",
  "One or more selected COD amounts were reserved by another operation":
    "حُجزت بعض المستحقات في عملية أخرى. حدّث القائمة قبل المتابعة.",
  "Requested amount does not match the selected COD shipments":
    "المبلغ المطلوب لا يطابق مجموع مستحقات الشحنات المحددة.",
  "Selected COD amount must be greater than zero":
    "يجب أن يكون مبلغ التحصيل المحدد أكبر من صفر.",
  "Duplicate shipment IDs are not allowed":
    "لا يمكن اختيار الشحنة نفسها أكثر من مرة.",
  "Transfer amount must be positive and use at most two decimal places":
    "أدخل مبلغًا أكبر من صفر وبمنزلتين عشريتين كحد أقصى.",
  "User ID and at least one COD shipment are required":
    "اختر الحساب وشحنة تحصيل واحدة على الأقل.",
  "Users cannot apply their own affiliate code":
    "لا يمكنك استخدام رمز الإحالة الخاص بك.",
  "An affiliate code has already been applied":
    "سبق ربط هذا الحساب برمز إحالة.",
  "Phone or email is required": "أدخل رقم الهاتف أو البريد الإلكتروني.",
  Unauthorized: "انتهت جلسة الدخول أو يلزم تسجيل الدخول مجددًا.",
  Forbidden: "ليس لديك صلاحية تنفيذ هذه العملية.",
  "User not found": "لم يُعثر على الحساب المطلوب.",
  "Request type not allowed": "نوع الطلب غير مدعوم.",
  "Request not created": "تعذّر إنشاء الطلب. راجع السجل قبل إعادة الإرسال.",
  Required: "هذا الحقل مطلوب.",
};
const technical =
  /(?:stack|trace|Cannot read properties|undefined|ECONN|ENOTFOUND|SQL|Mongo|secret|api.?key|credentials|https?:\/\/|<html|<script|AWS|AccessDenied)/i;

/** Never expose transport errors, stack traces, secrets or untranslated provider diagnostics. */
export function localizeErrorText(message: unknown, fallback: string): string {
  if (typeof message !== "string" || !message.trim() || technical.test(message))
    return fallback;
  // Older deployed renderers return the raw Puppeteer timeout in a JSON Blob.
  const text = message
    .trim()
    .replace(
      /^Navigation timeout of \d+ ms exceeded$/,
      "Waybill rendering timed out. Please try again.",
    );
  if (!i18n.language?.startsWith("ar"))
    return text.length <= 500 ? text : fallback;
  if (messages[text]) return messages[text];
  if (/^(phone|email) already in use$/i.test(text))
    return /phone/i.test(text)
      ? messages["Phone already in use"]
      : messages["Email already in use"];
  if (/Storage type .*must be supported by both plan and warehouse/i.test(text))
    return "نوع التخزين المحدد غير مدعوم في الباقة والمستودع معًا.";
  if (
    /insufficient.*(?:balance|funds)|not enough.*(?:balance|funds)/i.test(text)
  )
    return "الرصيد المتاح لا يكفي لإتمام العملية.";
  if (/not found/i.test(text))
    return "لم يُعثر على السجل المطلوب. حدّث الصفحة وتأكد من توفره.";
  if (/permission|forbidden|access denied/i.test(text))
    return messages.Forbidden;
  if (/already.*(?:paid|settled|processed)/i.test(text))
    return "تمت معالجة هذه العملية مسبقًا. حدّث السجل للتحقق من النتيجة.";
  if (/already.*(?:pending|request)/i.test(text))
    return "يوجد طلب سابق لهذه العملية. راجع حالته قبل إعادة الإرسال.";
  if (/insufficient.*stock|not enough.*(?:stock|quantity)/i.test(text))
    return "الكمية المتاحة لا تكفي. حدّث المخزون وراجع الكميات المطلوبة.";
  if (
    /Expected .*received|Invalid enum value|Invalid input|must contain|must be|is required/i.test(
      text,
    )
  )
    return "راجع قيمة هذا الحقل؛ القيمة المطلوبة غير مكتملة أو غير صحيحة.";
  // Preserve server-localized business messages, but not a mixed raw English diagnostic.
  return /[\u0600-\u06ff]/.test(text) && text.length <= 500 ? text : fallback;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  const value = error as {
    status?: number | string;
    code?: string;
    data?: unknown;
    response?: { status?: number; data?: unknown };
    message?: unknown;
  };
  const status = value?.response?.status ?? value?.status;
  if (status === "NETWORK_ERROR" || value?.code === "ERR_NETWORK")
    return i18n.language?.startsWith("ar")
      ? "تعذّر الاتصال بالخادم. تحقق من اتصالك ثم أعد المحاولة."
      : "Cannot reach the server. Check your connection and try again.";
  if (status === 429)
    return i18n.language?.startsWith("ar")
      ? "محاولات كثيرة خلال وقت قصير. انتظر قليلًا ثم أعد المحاولة."
      : "Too many attempts. Please wait and try again.";
  const data = (value?.response?.data ?? value?.data) as {
    message?: unknown;
    errors?: unknown;
    error?: unknown;
  };
  const candidate =
    data?.message ??
    data?.errors ??
    data?.error ??
    (typeof data === "string" ? data : value?.message);
  const entries = Array.isArray(candidate) ? candidate : [candidate];
  const texts = entries
    .flatMap((item) => {
      const message =
        typeof item === "object" && item && "message" in item
          ? (item as { message?: unknown }).message
          : item;
      if (message && typeof message === "object") {
        const localized = message as Record<string, unknown>;
        return [localized[i18n.language?.startsWith("ar") ? "ar" : "en"]];
      }
      return [message];
    })
    .map((text) => localizeErrorText(text, fallback));
  return [...new Set(texts)].filter(Boolean).slice(0, 4).join("\n") || fallback;
}
