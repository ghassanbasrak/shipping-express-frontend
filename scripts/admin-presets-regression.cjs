// Unit tests for admin permission presets and audit log type helpers (audit slide 2).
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
// Results come from a separate vm realm; compare through JSON.
const plain = (value) => JSON.parse(JSON.stringify(value));
const admins = load("src/app/main/admins-app/Utils.ts");
const logs = load("src/app/main/logs-app/Utils.ts");
const permissions = load("src/app/auth/permissions.ts");
const flags = (rows, feature) => {
  const row = rows.find((r) => r.feature === feature);
  return row && [row.accessView, row.accessCreate, row.accessUpdate, row.accessDelete];
};
const row = (feature, all = true, extra = {}) => ({
  feature,
  accessView: all,
  accessCreate: all,
  accessUpdate: all,
  accessDelete: all,
  ...extra,
});

test("every preset grant refers to a feature the editor supports", () => {
  const known = Object.values(admins.featureTypes);
  for (const preset of admins.adminPermissionPresets)
    for (const grant of preset.grants)
      assert.ok(known.includes(grant.feature), `${preset.id}: ${grant.feature}`);
});
test("the accountant preset never grants delete", () => {
  const rows = admins.applyAdminPermissionPreset("accountant", []);
  assert.ok(rows.length > 0);
  assert.equal(rows.some((r) => r.accessDelete), false);
});
test("warehouse employee routes require the matching feature and do not expose finance or plans", () => {
  const user = { role: "employee", features: admins.applyAdminPermissionPreset("warehouse-keeper", []) };
  for (const route of ["/storage/warehouses", "/storage/products/qa", "/storage/supply-requests/qa"])
    assert.equal(permissions.hasPagePermission(route,user),true,route);
  for (const route of ["/storage/plans", "/storage/subscriptions", "/storage/warehouses/new", "/payments/all", "/admins"])
    assert.equal(permissions.hasPagePermission(route,user),false,route);
});
test("an employee with empty permissions has no implicit feature access", () => {
  const user = { role: "employee", features: [] };
  assert.equal(permissions.hasOperationPermission("shipments","update",user),false);
  assert.equal(permissions.hasPagePermission("/shipments/all/all",user),false);
  assert.equal(permissions.hasPagePermission("/home",user),true);
});
test("new storage grants are opt-in when changing to employee role", () => {
  const features=admins.toAdminRoleFeatures("employee").map(x=>x.feature);
  assert.equal(features.includes("storage-products"),false);
  assert.equal(features.includes("supply-requests"),false);
});
const z = require("zod").z;
const approvals = load("src/app/main/withdraw-requests-app/models/WithdrawRequestSchema.ts", {
  "zod": require("zod"),
  "src/app/main/utils/validations": {
    requiredStringValidation:()=>z.string().min(1), optionalStringValidation:()=>z.string().optional(),
    requiredNumberValidation:()=>z.number(),
  }, "../../utils/currencyFormatter":()=>"",
});
test("bank approval requires an HTTP receipt, wallet transfer does not", () => {
  const schema=approvals.withdrawRequestApprovalSchema(x=>x);
  const details={bank:"bank",transactionReference:"ref"};
  assert.equal(schema.safeParse(details).success,false);
  assert.equal(schema.safeParse({...details,transactionImageUrl:"javascript:alert(1)"}).success,false);
  assert.equal(schema.safeParse({...details,transactionImageUrl:"https://example.test/receipt.png"}).success,true);
  assert.equal(approvals.withdrawRequestApprovalSchema(x=>x,true).safeParse({}).success,true);
});
test("applying a preset keeps nested ids of rows it updates", () => {
  const rows = admins.applyAdminPermissionPreset("accountant", [
    row("payments", false, { id: "nested-1", _id: "nested-1" }),
  ]);
  const payments = rows.find((r) => r.feature === "payments");
  assert.equal(payments.id, "nested-1");
  assert.deepEqual(flags(rows, "payments"), [true, false, false, false]);
});
test("applying a preset drops known features it omits", () => {
  const rows = admins.applyAdminPermissionPreset("technical-support", [
    row("coupons"),
  ]);
  assert.equal(rows.some((r) => r.feature === "coupons"), false);
});
test("applying a preset preserves grants for unknown features", () => {
  const unknown = row("backend-only-feature", true, { id: "x" });
  const rows = admins.applyAdminPermissionPreset("accountant", [unknown]);
  assert.deepEqual(plain(rows.find((r) => r.feature === "backend-only-feature")), plain(unknown));
});
test("applying a preset does not mutate its input", () => {
  const input = [row("payments", false)];
  const before = JSON.stringify(input);
  admins.applyAdminPermissionPreset("accountant", input);
  assert.equal(JSON.stringify(input), before);
});
test("warehouse keeper grants inventory operations without financial or staff access", () => {
  const rows = admins.applyAdminPermissionPreset("warehouse-keeper", [row("payments")]);
  assert.deepEqual(flags(rows, "warehouses"), [true,false,false,false]);
  assert.deepEqual(flags(rows, "storage-products"), [true,false,true,false]);
  assert.deepEqual(flags(rows, "supply-requests"), [true,false,true,false]);
  assert.equal(rows.length,3);
});
test("an unknown preset id changes nothing", () => {
  const input = [row("payments", false)];
  assert.deepEqual(
    plain(admins.applyAdminPermissionPreset("does-not-exist", input)),
    plain(input),
  );
});
test("a duplicated feature row is deduplicated", () => {
  const rows = admins.applyAdminPermissionPreset("accountant", [
    row("payments", false),
    row("payments", false),
  ]);
  assert.equal(rows.filter((r) => r.feature === "payments").length, 1);
});

const specLogTypes = [
  "transaction",
  "payment",
  "shipment",
  "user",
  "request",
  "subscription",
  "notification",
  "coupon",
];
test("the log type filter covers every type in the API contract", () => {
  assert.deepEqual(
    [...Object.values(logs.logsType)].sort(),
    [...specLogTypes].sort(),
  );
});
test("every log type has a title and a color", () => {
  for (const type of specLogTypes) {
    assert.ok(logs.toLogsTypeTitle(type), `title ${type}`);
    assert.ok(logs.toLogsTypeColor(type), `color ${type}`);
  }
});
