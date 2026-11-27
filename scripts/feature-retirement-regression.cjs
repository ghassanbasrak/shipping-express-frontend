const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const retired = [
  "merchant-statistics-new-app",
  "auth-requests-app",
  "verification-requests-app",
];
let passed = 0;
function check(name, run) {
  run();
  passed++;
  console.log("PASS " + name);
}
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
function files(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((item) =>
      item.isDirectory()
        ? files(path.join(dir, item.name))
        : /\.[jt]sx?$/.test(item.name)
          ? [path.join(dir, item.name)]
          : [],
    );
}
check("Retired feature folders are absent", () => {
  for (const feature of retired)
    assert(!fs.existsSync(path.join(root, "src/app/main", feature)));
});
check("Zoho and Odoo integrations, displays, model fields and translations are absent from runtime sources", () => {
  const pattern = /zoho|odoo|زوهو|[اأ]ودو/i;
  for (const file of files(path.join(root, "src")))
    assert(!pattern.test(fs.readFileSync(file, "utf8")), file);
  const manifest = JSON.parse(read("package.json"));
  for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }))
    assert(!pattern.test(name), name);
});
check("Ledger, report and shipment tables exclude retired accounting columns for every role and balance", () => {
  const ts = require("typescript"), vm = require("node:vm");
  const exports = {};
  const source = ts.transpileModule(read("src/app/main/transactions-app/shared-components/TransactionFields.tsx"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const imports = {
    "react/jsx-runtime": require("react/jsx-runtime"),
    "src/app/auth/permissions": { hasOperationPermission: () => true },
    "app/shared-components/custom-table/Utils": { TableDataTypes: { normal: "normal", money: "money", date: "date", actions: "actions" } },
    "../Utils": { transactionTypes: { deposit: "deposit", withdraw: "withdraw" }, transactionStatement: () => "", transactionAmountWithTax: row => row.amount, safeTransactionUrl: url => url },
    "../../countries-app/Utils": { displayName: value => value },
  };
  vm.runInNewContext(source, { exports, require: name => { assert(name in imports, name); return imports[name]; } });
  for (const role of ["admin", "employee", "user"])
    for (const balance of ["wallet", "cod", "all"])
      for (const context of ["ledger", "report", "shipment"]) {
        const fields = exports.default(key => key, { role }, balance, context);
        for (const field of fields) {
          assert(!/zoho|odoo/i.test(field.id));
          assert.notEqual(field.label, "QOYOD_ID");
        }
        assert(fields.some(field => field.id === "reference"));
        assert(fields.some(field => field.id === "amount"));
        assert(fields.some(field => field.id === "currentBalance"));
        if (balance === "wallet" && context === "ledger")
          assert.equal(fields.find(field => field.id === "actions").actions[0].linkGetter({ invoiceUrl: "https://example.test/invoice.pdf" }), "https://example.test/invoice.pdf");
      }
});
check(
  "Runtime sources have no retired feature imports, routes, namespaces or endpoints",
  () => {
    const pattern =
      /merchant-statistics-new|merchantStatisticsNew|MerchantStatisticsNew|auth-requests|authRequests|AuthRequests|AuthRequest|AUTH_REQUESTS|MERCHANT_STATISTICS_NEW|statistics-new|verification-requests|verificationRequests|VerificationRequests|IVerificationRequest|VERIFICATION_REQUESTS/;
    for (const file of files(path.join(root, "src")))
      assert(!pattern.test(fs.readFileSync(file, "utf8")), file);
  },
);
check(
  "Route registry retains original statistics and wildcard 404 handling",
  () => {
    const routes = read("src/app/configs/routesConfig.tsx");
    assert(routes.includes("../main/merchant-statistics-app/"));
    assert(routes.includes('path: "*"'));
    assert(routes.includes('to="error/404"'));
  },
);
check(
  "Merchant profiles retain account authorization without retired verification controls",
  () => {
    const info = read(
      "src/app/main/merchants-app/merchant/tabs/UserInfoTab.tsx",
    );
    assert(!info.includes('/verify-account'));
    assert(info.includes('merchant.isAuthorized'));
    assert(!info.includes('t("AUTHORIZE")'));
  },
);
check(
  "Carrier authorization eligibility remains part of the shipment contract",
  () => {
    const source = read("src/app/main/shipments-app/shipment/Shipment.tsx");
    assert(source.includes("isAuthorizationRequired"));
    assert(source.includes("isAuthorized"));
  },
);
check(
  "Original statistics report helpers and PDF export remain available",
  () => {
    for (const file of [
      "MerchantStatisticsApi.ts",
      "Utils.ts",
      "merchant-statistics/components/StatisticsReportHeader.tsx",
      "merchant-statistics/components/StatisticsAmounts.tsx",
    ])
      assert(
        fs.existsSync(
          path.join(root, "src/app/main/merchant-statistics-app", file),
        ),
      );
    assert(
      read(
        "src/app/main/merchant-statistics-app/MerchantStatisticsApi.ts",
      ).includes('"v1/users/statistics"'),
    );
  },
);
check(
  "Merchant-review onboarding stays retired while phone/email code verification is restored",
  () => {
    const api = read("src/app/main/auth-app/AuthApi.ts");
    assert(!api.includes("submitVerification"));
    assert(!api.includes("VerificationRequests"));
    assert(!fs.existsSync(path.join(root, "src/app/main/auth-app/verify-account")));
    assert(!read("src/app/auth/permissions.ts").includes("verificationStatus"));
    assert(fs.existsSync(path.join(root, "src/app/main/auth-app/contact-verification/ContactVerificationPage.tsx")));
  },
);
check(
  "Permission defaults, staff audit links and workspace shortcuts exclude verification review",
  () => {
    for (const file of [
      "src/app/main/admins-app/Utils.ts",
      "src/app/main/home-app/Utils.ts",
      "src/app/main/dashboard/dashboard/DashboardContent.tsx",
      "src/app/configs/navigationConfig.ts",
    ])
      assert(!read(file).includes("verification-requests"), file);
  },
);
check(
  "Migration inventory retains historical areas and counts explicit exclusions accurately",
  () => {
    const ledger = JSON.parse(read("migration-status.json"));
    for (const feature of retired)
      assert.equal(
        ledger.features.find((row) => row.feature === feature).status,
        "excluded",
      );
    for (const status of ["migrated", "excluded", "partial", "pending"])
      assert.equal(
        ledger.counts[status],
        ledger.features.filter((row) => row.status === status).length,
      );
    assert.equal(
      Object.entries(ledger.counts)
        .filter(([key]) => key !== "featureAreas")
        .reduce((sum, [, value]) => sum + value, 0),
      ledger.counts.featureAreas,
    );
  },
);
console.log(`${passed}/${passed} feature-retirement checks passed.`);
