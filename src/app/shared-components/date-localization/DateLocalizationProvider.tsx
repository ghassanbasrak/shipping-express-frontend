import type { PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";
import { arSA, enGB } from "date-fns/locale";
import type { Locale } from "date-fns";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import {
  LocalizationProvider,
  type LocalizationProviderProps,
} from "@mui/x-date-pickers/LocalizationProvider";

const arabicText: NonNullable<
  LocalizationProviderProps<Date, Locale>["localeText"]
> = {
  previousMonth: "الشهر السابق",
  nextMonth: "الشهر التالي",
  openPreviousView: "العرض السابق",
  openNextView: "العرض التالي",
  calendarViewSwitchingButtonAriaLabel: (view) =>
    view === "year" ? "الانتقال إلى عرض الأيام" : "الانتقال إلى عرض السنوات",
  start: "البداية",
  end: "النهاية",
  cancelButtonLabel: "إلغاء",
  clearButtonLabel: "مسح",
  okButtonLabel: "تأكيد",
  todayButtonLabel: "اليوم",
  datePickerToolbarTitle: "اختيار التاريخ",
  dateTimePickerToolbarTitle: "اختيار التاريخ والوقت",
  timePickerToolbarTitle: "اختيار الوقت",
  dateRangePickerToolbarTitle: "اختيار الفترة",
  clockLabelText: (_, time, adapter) =>
    time && adapter.isValid(time)
      ? `اختيار الوقت، الوقت المحدد ${adapter.format(time, "fullTime24h")}`
      : "اختيار الوقت",
  hoursClockNumberText: (value) => `${value} ساعة`,
  minutesClockNumberText: (value) => `${value} دقيقة`,
  secondsClockNumberText: (value) => `${value} ثانية`,
  selectViewText: (view) =>
    ({
      hours: "اختيار الساعة",
      minutes: "اختيار الدقيقة",
      seconds: "اختيار الثانية",
      meridiem: "اختيار الفترة",
    })[view],
  calendarWeekNumberHeaderLabel: "رقم الأسبوع",
  calendarWeekNumberHeaderText: "#",
  calendarWeekNumberAriaLabelText: (week) => `الأسبوع ${week}`,
  calendarWeekNumberText: (week) => String(week),
  openDatePickerDialogue: () => "اختيار التاريخ",
  openTimePickerDialogue: () => "اختيار الوقت",
  fieldClearLabel: "مسح القيمة",
  timeTableLabel: "اختيار الوقت",
  dateTableLabel: "اختيار التاريخ",
  fieldYearPlaceholder: () => "سنة",
  fieldMonthPlaceholder: () => "شهر",
  fieldDayPlaceholder: () => "يوم",
  fieldWeekDayPlaceholder: () => "اليوم",
  fieldHoursPlaceholder: () => "ساعة",
  fieldMinutesPlaceholder: () => "دقيقة",
  fieldSecondsPlaceholder: () => "ثانية",
  fieldMeridiemPlaceholder: () => "الفترة",
};

export default function DateLocalizationProvider({
  children,
}: PropsWithChildren) {
  const { i18n } = useTranslation();
  const arabic = i18n.language.startsWith("ar");
  return (
    <LocalizationProvider
      dateAdapter={AdapterDateFns}
      adapterLocale={arabic ? arSA : enGB}
      localeText={arabic ? arabicText : undefined}
      dateFormats={{
        keyboardDate: "dd/MM/yyyy",
        keyboardDateTime24h: "dd/MM/yyyy HH:mm",
      }}
    >
      {children}
    </LocalizationProvider>
  );
}
