const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const ts = require("typescript");
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      fileName: file,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      exports,
      Date,
      Intl,
      require: (name) => {
        if (name in imports) return imports[name];
        throw new Error("Unexpected import " + name);
      },
    },
  );
  return exports;
}
const dates = load("src/app/main/utils/dateFormatter.ts");
const format = dates.default;
let checks = 0;
function check(title, run) {
  run();
  console.log("PASS " + title);
  checks++;
}
check(
  "UTC midnight boundary consistently becomes the Saudi calendar day",
  () => {
    assert.equal(format("2026-11-29T23:13:00.000Z"), "30/11/2026");
    assert.equal(
      format("2026-11-29T23:13:00.000Z", { withTime: true }),
      "30/11/2026 02:13",
    );
  },
);
check("Browser timezone does not change business timestamps", () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ["UTC", "America/Los_Angeles", "Asia/Tokyo"]) {
      process.env.TZ = zone;
      assert.equal(
        format("2026-11-29T23:13:00Z", { withTime: true }),
        "30/11/2026 02:13",
      );
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
check(
  "Gregorian calendar, leap days, plain dates and 24-hour midnight are stable",
  () => {
    assert.equal(format("2028-02-29"), "29/02/2028");
    assert.equal(
      format("2026-12-01T00:00:00+03:00", { withTime: true }),
      "01/12/2026 00:00",
    );
    assert.equal(
      new Intl.DateTimeFormat(dates.appDateLocale("ar-SA")).resolvedOptions()
        .calendar,
      "gregory",
    );
  },
);
check(
  "Absent/invalid values are placeholders; numeric epoch is valid; Date inputs remain unchanged",
  () => {
    for (const value of [undefined, null, "", "bad-date", new Date(NaN)])
      assert.equal(format(value), "—");
    assert.equal(format(null, { placeholder: "--" }), "--");
    assert.equal(format(0, { withTime: true }), "01/01/1970 03:00");
    const date = new Date("2026-11-29T23:13:00Z");
    const original = date.toISOString();
    format(date);
    assert.equal(date.toISOString(), original);
  },
);
const table = load("src/app/shared-components/custom-table/Utils.ts", {
  "src/app/main/utils/dateFormatter": dates,
  "src/app/main/utils/currencyFormatter": { default: String },
  "src/app/main/utils/localeString": { default: (v) => v },
});
check(
  "Table/export dates share the same timestamp and include requested time",
  () => {
    const row = { id: "record", createdAt: "2026-11-29T23:13:00Z" };
    for (const withTime of [true, false]) {
      const field = {
        id: "createdAt",
        type: table.TableDataTypes.date,
        withTime,
      };
      assert.equal(
        table.customTableValueFormatter(
          field,
          row,
          row.createdAt,
          [row],
          String,
        ),
        format(row.createdAt, { withTime }),
      );
    }
    assert.equal(
      table.customTableValueFormatter(
        { type: table.TableDataTypes.date, valueFormatter: () => "custom" },
        row,
        row.createdAt,
        [row],
        String,
      ),
      "custom",
    );
  },
);
check("Arabic pagination labels cover all navigation actions", () => {
  const ar = load("src/app/main/utils/public-i18n/ar.ts").default;
  const labels = table.getTableTranslations(
    (key) => ar[key],
  ).MuiTablePagination;
  assert.equal(
    labels.labelDisplayedRows({ from: 1, to: 10, count: 25 }),
    "1–10 من أصل 25",
  );
  for (const action of ["first", "last", "next", "previous"])
    assert.match(labels.getItemAriaLabel(action), /الصفحة/);
});
check(
  "Calendar localization and format follow UI language on the same provider",
  () => {
    const language = { language: "ar" };
    const Provider = load(
      "src/app/shared-components/date-localization/DateLocalizationProvider.tsx",
      {
        "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
        "react-i18next": { useTranslation: () => ({ i18n: language }) },
        "date-fns/locale": { arSA: "arabic", enGB: "english" },
        "@mui/x-date-pickers/AdapterDateFns": { AdapterDateFns: "adapter" },
        "@mui/x-date-pickers/LocalizationProvider": {
          LocalizationProvider: "provider",
        },
      },
    ).default;
    const ar = Provider({ children: "child" }).props;
    assert.equal(ar.adapterLocale, "arabic");
    assert.equal(ar.dateFormats.keyboardDate, "dd/MM/yyyy");
    assert.equal(ar.localeText.clearButtonLabel, "مسح");
    language.language = "en";
    const en = Provider({ children: "child" }).props;
    assert.equal(en.adapterLocale, "english");
    assert.equal(en.localeText, undefined);
  },
);
console.log(`${checks} date-display regression groups passed.`);
