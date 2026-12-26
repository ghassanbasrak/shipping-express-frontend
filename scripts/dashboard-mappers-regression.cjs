// Unit tests for the tolerant dashboard response mappers and WMS summaries (audit slide 3).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("../node_modules/typescript");

function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    {
      exports,
      require: (name) => {
        if (name in imports) return imports[name];
        throw Error(`unmocked import ${name}`);
      },
    },
  );
  return exports;
}
const plain = (value) => JSON.parse(JSON.stringify(value));
const overviewUtils = {
  overviewNumber: (value) =>
    typeof value === "number" && Number.isFinite(value)
      ? value
      : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))
        ? Number(value)
        : null,
};
const dir = "src/app/main/dashboard/";
const mappers = load(dir + "responseMappers.ts", {
  "app/shared-components/overview/Utils": overviewUtils,
});
// supplyStatuses is the only export wmsSummary needs; stub the storage module's heavy imports.
const storage = load("src/app/main/storage-app/Utils.ts", {
  "src/app/main/utils/apiErrorMessage": { getApiErrorMessage: () => "" },
  "../storage-subscriptions-app/Utils": { storageSubscriptionStatus: {} },
  "src/app/auth/permissions": { hasOperationPermission: () => true },
});
const wms = load(dir + "wmsSummary.ts", {
  "app/shared-components/overview/Utils": overviewUtils,
  "../storage-app/Utils": storage,
});
const keys = mappers.dashboardMetricKeys;

test("a real zero total is an ok metric, not unavailable", () => {
  const metric = mappers.mapDashboardMetric({ total: 0 }, keys.shipmentsTotal);
  assert.equal(metric.state, "ok");
  assert.equal(metric.value, 0);
});
test("a missing total key is unexpected, never 0", () => {
  const metric = mappers.mapDashboardMetric({ count: 5 }, keys.shipmentsTotal);
  assert.equal(metric.state, "unexpected");
  assert.equal(metric.value, null);
});
test("non-object responses are unexpected", () => {
  for (const response of [undefined, null, "oops", 7])
    assert.equal(mappers.mapDashboardMetric(response, keys.shipmentsTotal).state, "unexpected");
});
test("snake_case metric keys and a change value are read", () => {
  const metric = mappers.mapDashboardMetric(
    { active_merchants: 12, active_merchants_change: -3 },
    keys.activeMerchants,
  );
  assert.equal(metric.value, 12);
  assert.equal(metric.change, -3);
});
test("revenue keeps the returned currency and leaves it unspecified when absent", () => {
  assert.equal(mappers.mapDashboardMetric({ revenue: 167, currency: "SAR" }, keys.revenue).currency, "SAR");
  assert.equal(mappers.mapDashboardMetric({ revenue: 167 }, keys.revenue).currency, undefined);
});

test("rows are accepted bare or wrapped, and wrapper keys are tolerated", () => {
  for (const response of [[{ a: 1 }], { data: [{ a: 1 }] }, { results: [{ a: 1 }] }, { merchants: [{ a: 1 }] }])
    assert.equal(mappers.unwrapDashboardRows(response).state, "ok");
});
test("an empty list is ok with no rows, while a non-list is unexpected", () => {
  const empty = mappers.unwrapDashboardRows([]);
  assert.equal(empty.state, "ok");
  assert.equal(empty.rows.length, 0);
  assert.equal(mappers.unwrapDashboardRows({ message: "hi" }).state, "unexpected");
  assert.equal(mappers.unwrapDashboardRows("x").state, "unexpected");
});
test("merchant rows read snake_case and camelCase keys", () => {
  const snake = mappers.mapDashboardMerchantRow({ merchant_name: "A", total_sales: 10, orders_count: 2, growth_percentage: 5 });
  const camel = mappers.mapDashboardMerchantRow({ merchantName: "A", totalSales: 10, ordersCount: 2, growthPercentage: 5 });
  assert.deepEqual(plain(snake), plain(camel));
  assert.equal(snake.orders, 2);
});

test("alerts keep zero counters and mark absent ones unavailable", () => {
  const alerts = mappers.mapDashboardAlerts({
    urgent_support_tickets: 0,
    shipments_delayed: 4,
  });
  assert.equal(alerts.values.urgentSupportTickets ?? alerts.values.urgent_support_tickets, 0);
  assert.equal(
    Object.values(alerts.values).some((v) => v === null),
    true,
  );
});
test("a non-object alerts response is unexpected", () => {
  assert.equal(mappers.mapDashboardAlerts("nope").state, "unexpected");
});

const stages = (o) => ({ order: 0, processing: 0, delivered: 0, canceled: 0, returned: 0, refundedToCustomer: 0, ...o });
test("carrier flow for all sums local and international and excludes cod", () => {
  const response = {
    local: stages({ delivered: 6, returned: 1 }),
    international: stages({ delivered: 0, canceled: 3 }),
    cod: stages({ delivered: 99 }),
  };
  const all = mappers.resolveCarrierFlowStages(response, "all");
  assert.equal(all.delivered, 6);
  assert.equal(all.canceled, 3);
  assert.equal(all.returned, 1);
});
test("carrier flow for all is unavailable when only one scope is returned", () => {
  assert.equal(mappers.resolveCarrierFlowStages({ local: stages({ delivered: 1 }) }, "all"), null);
});
test("a flat stage object is used as returned", () => {
  const flat = mappers.resolveCarrierFlowStages(stages({ delivered: 2 }), "all");
  assert.equal(flat.delivered, 2);
});
test("rates are percentages of the summed stages", () => {
  const result = mappers.carrierStageRates(stages({ order: 2, processing: 2, delivered: 6, canceled: 0, returned: 0 }));
  assert.equal(result.total, 10);
  assert.equal(result.rows.find((r) => r.stage === "delivered").rate, 60);
});
test("a zero total yields unavailable rates, not 0%", () => {
  const result = mappers.carrierStageRates(stages({}));
  assert.equal(result.total, 0);
  assert.equal(result.rows.every((r) => r.rate === null), true);
});
test("missing stage data yields no total and no rates", () => {
  const result = mappers.carrierStageRates(null);
  assert.equal(result.total, null);
  assert.equal(result.rows.every((r) => r.rate === null), true);
});

test("pending supply requests are counted and unknown statuses flagged", () => {
  const summary = wms.summarizeSupplyRequests([
    { status: "pending" },
    { status: "pending" },
    { status: "received" },
    { status: "mystery" },
    {},
  ]);
  assert.equal(summary.state, "ok");
  assert.equal(summary.total, 5);
  assert.equal(summary.pending, 2);
  assert.equal(summary.unknownStatus, 2);
});
test("a non-array supply response is unexpected", () => {
  assert.equal(wms.summarizeSupplyRequests({ results: [] }).state, "unexpected");
});
test("stored units sum valid quantities, count zero-stock lines, and skip invalid ones", () => {
  const summary = wms.summarizeStoredProducts([
    { quantity: 5 },
    { quantity: 0 },
    { quantity: "7" },
    { quantity: -1 },
    { quantity: null },
    {},
  ]);
  assert.equal(summary.state, "ok");
  assert.equal(summary.lines, 6);
  assert.equal(summary.units, 12);
  assert.equal(summary.stockedLines, 2);
  assert.equal(summary.invalidLines, 3);
});
test("an empty inventory is ok with zero units", () => {
  const summary = wms.summarizeStoredProducts([]);
  assert.equal(summary.state, "ok");
  assert.equal(summary.units, 0);
});
test("fractional, unsafe and overflowing inventory quantities never become confirmed totals", () => {
  for (const quantity of [1.5, Number.MAX_SAFE_INTEGER+1])
    assert.equal(wms.summarizeStoredProducts([{quantity}]).invalidLines,1);
  assert.equal(wms.summarizeStoredProducts([{quantity:Number.MAX_SAFE_INTEGER},{quantity:1}]).state,"unexpected");
});

// Money display (shared overview formatter): currency stays attached but can wrap cleanly.
const overviewFormat = load("src/app/shared-components/overview/Utils.ts", {
  "src/app/main/utils/dateFormatter": { APP_TIME_ZONE: "UTC", appDateLocale: (l) => l },
});
test("money shows the supplied currency code and amount in English and Arabic", () => {
  for (const language of ["en", "ar"]) {
    const text = overviewFormat.overviewMoney(4170, language, "SAR");
    assert.match(text, /SAR/, language);
    assert.match(text, /4,170\.00/, language);
  }
});
test("money never joins the code and amount with a no-break space", () => {
  for (const language of ["en", "ar"])
    assert.equal(/ /.test(overviewFormat.overviewMoney(4170, language, "SAR")), false, language);
});
test("signed percentages keep the sign first in Arabic and are unchanged in English", () => {
  assert.equal(overviewFormat.overviewPercent(100, "en"), "+100%");
  assert.equal(overviewFormat.overviewPercent(-2, "en"), "-2%");
  assert.equal(overviewFormat.overviewPercent(0, "en"), "0%");
  const ar = overviewFormat.overviewPercent(100, "ar");
  assert.equal(ar.startsWith("\u200E"), true);
  assert.equal(ar.endsWith("\u200E"), true);
  assert.equal(ar.includes("+"), true);
  assert.equal(overviewFormat.overviewPercent(undefined, "ar"), "—");
});
test("money without a currency is never relabeled, and invalid values stay a dash", () => {
  assert.equal(/[A-Za-z]{3}/.test(overviewFormat.overviewMoney(1200, "ar")), false);
  assert.equal(overviewFormat.overviewMoney(undefined, "ar", "SAR"), "—");
  assert.equal(overviewFormat.overviewMoney("abc", "en", "SAR"), "—");
});
