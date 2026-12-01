const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const ts = require("typescript");
function load(file, imports = {}, globals = {}) {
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
      console,
      URL,
      ...globals,
      require: (name) => {
        if (name in imports) return imports[name];
        return require(name);
      },
    },
    { filename: file },
  );
  return exports;
}
const base = "src/app/main/transactions-app/";
const permissions = load("src/app/auth/permissions.ts");
let keys = 0;
const utils = load(
  base + "Utils.ts",
  {
    "src/app/auth/permissions": permissions,
    "../countries-app/Utils": { displayName: (x) => x },
  },
  { crypto: { randomUUID: () => `test-key-${++keys}` } },
);
const good = {
  userId: "owner",
  type: "deposit",
  relatedBalance: "wallet",
  amount: 1.25,
  operationType: "adjustment",
  applyTax: true,
  notes: " QA ",
};
let checks = 0;
function check(name, run) {
  run();
  checks++;
  console.log("PASS " + name);
}
const t = (x) => x;
const plain = (x) => JSON.parse(JSON.stringify(x));
const { execFileSync } = require("node:child_process");
const indexed = (file) =>
  execFileSync("git", ["show", ":" + file], { encoding: "utf8" });
check("unrelated transaction page and header retained", () => {
  for (const file of [
    "transaction/Transaction.tsx",
    "transactions/TransactionsHeader.tsx",
  ])
    assert.equal(
      fs.readFileSync(base + file, "utf8").replace(/\r\n/g, "\n"),
      indexed(base + file).replace(/\r\n/g, "\n"),
    );
});
check("deposit and withdrawal enum values match backend contract", () => {
  assert.deepEqual(Object.values(utils.depositTransactionTypes), [
    "bankTransfer",
    "financialGift",
    "adjustment",
    "other",
  ]);
  assert.deepEqual(Object.values(utils.withdrawTransactionTypes), [
    "externalTransfer",
    "accountClosure",
    "adjustment",
    "other",
  ]);
  assert.equal(utils.canManageTransaction({ role: "admin" }, "cod"), true);
});
const validators = load("src/app/main/utils/validations.ts", {
  "src/i18n": { t: (x) => x },
});
const schema = load(base + "models/TransactionSchema.ts", {
  "src/app/main/utils/validations": validators,
  "../Utils": utils,
}).transactionSchema(t);
check(
  "all direction-specific reasons accepted and old/mismatched values rejected",
  () => {
    for (const [type, options] of [
      ["deposit", utils.depositTransactionTypes],
      ["withdraw", utils.withdrawTransactionTypes],
    ])
      for (const operationType of Object.values(options))
        assert.equal(
          schema.safeParse({ ...good, type, operationType }).success,
          true,
        );
    for (const [type, operationType] of [
      ["deposit", "custom"],
      ["deposit", "externalTransfer"],
      ["withdraw", "bankTransfer"],
      ["withdraw", "visaFees"],
    ])
      assert.equal(
        schema.safeParse({ ...good, type, operationType }).success,
        false,
      );
  },
);
check(
  "Other requires actual notes while COD omission behavior stays intact",
  () => {
    assert.equal(
      schema.safeParse({ ...good, operationType: "other", notes: " " }).success,
      false,
    );
    assert.equal(
      schema.safeParse({
        ...good,
        relatedBalance: "cod",
        operationType: undefined,
        notes: "",
      }).success,
      true,
    );
  },
);
check("original inclusive VAT and COD previews retained", () => {
  const p = utils.transactionBalancePreview(
    { ...good, amount: 115 },
    { balance: 100, codBalance: 20 },
  );
  assert.equal(p.currentBalance, 200);
  assert.equal(p.taxAmount, 15);
  assert.equal(
    utils.transactionBalancePreview(
      { ...good, relatedBalance: "cod", amount: 5 },
      { balance: 100, codBalance: 20 },
    ).currentBalance,
    25,
  );
});
check("new key wraps the original save payload without changing fields", () => {
  for (const changes of [
    { operationType: "adjustment" },
    { operationType: "bankTransfer" },
    { relatedBalance: "cod" },
    { type: "withdraw", operationType: "externalTransfer" },
    { applyTax: false },
  ]) {
    const value = { ...good, ...changes };
    const original = utils.transactionSaveValues(value, t);
    const { idempotencyKey, ...payload } = utils.prepareTransactionSubmission(
      value,
      t,
    ).payload;
    assert.deepEqual(plain(payload), plain(original));
    assert.ok(idempotencyKey.length >= 8);
  }
});
check("unchanged retry retains the same key", () => {
  const a = utils.prepareTransactionSubmission(good, t);
  assert.equal(
    utils.prepareTransactionSubmission({ ...good }, t, a).idempotencyKey,
    a.idempotencyKey,
  );
});
check(
  "changes to amount, balance, tax, owner, direction, notes or reason renew key",
  () => {
    const a = utils.prepareTransactionSubmission(good, t);
    for (const changes of [
      { amount: 2 },
      { relatedBalance: "cod" },
      { applyTax: false },
      { userId: "other" },
      { type: "withdraw" },
      { notes: "different" },
      { operationType: "financialGift" },
    ])
      assert.notEqual(
        utils.prepareTransactionSubmission({ ...good, ...changes }, t, a)
          .idempotencyKey,
        a.idempotencyKey,
      );
  },
);
function definitionsFor(source) {
  const definitions = {};
  const api = {
    enhanceEndpoints: () => ({
      injectEndpoints: ({ endpoints }) => {
        Object.assign(
          definitions,
          endpoints({ query: (x) => x, mutation: (x) => x }),
        );
        return {};
      },
    }),
  };
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      exports,
      require: (name) => (name === "./Utils" ? utils : { apiService: api }),
    },
  );
  return definitions;
}
const current = definitionsFor(
  fs.readFileSync(base + "TransactionsApi.ts", "utf8"),
);
const original = definitionsFor(indexed(base + "TransactionsApi.ts"));
check(
  "POST changes only idempotencyKey across wallet/COD/tax/reason combinations",
  () => {
    for (const relatedBalance of ["wallet", "cod"])
      for (const type of ["deposit", "withdraw"])
        for (const applyTax of [true, false]) {
          const value = {
            ...good,
            relatedBalance,
            type,
            applyTax,
            idempotencyKey: "qa-stable-key-123",
          };
          const { idempotencyKey, ...wire } =
            current.createTransaction.query(value).data;
          assert.equal(idempotencyKey, value.idempotencyKey);
          const { idempotencyKey: originalKey, ...originalWire } =
            original.createTransaction.query(value).data;
          assert.deepEqual(plain(wire), plain(originalWire));
        }
  },
);
check("PATCH retains every original payload field and omission rule", () => {
  for (const relatedBalance of ["wallet", "cod"])
    for (const type of ["deposit", "withdraw"]) {
      const arg = {
        id: "record",
        value: { ...good, relatedBalance, type, applyTax: true },
      };
      assert.deepEqual(
        plain(current.updateTransaction.query(arg)),
        plain(original.updateTransaction.query(arg)),
      );
    }
});
// Run the actual table effect with controlled time; no HTTP calls or browser mocks.
const tableSource = fs.readFileSync(
  "src/app/main/shipments-app/shipments/ShipmentsTable.tsx",
  "utf8",
);
const effect = tableSource.match(
  /\/\/ Booking may finish[\s\S]*?useEffect\(\(\) => \{([\s\S]*?)\n  \}, \[/,
)[1];
check(
  "shipment read retries are bounded, cleaned up and never resubmit booking",
  () => {
    let scheduled,
      reads = 0,
      attempts = 0,
      cleared = false;
    const state = {
      waitingForCreated: true,
      allowed: true,
      ready: "a",
      key: "a",
      isFetching: false,
      datesValid: true,
      filters: { viewType: "table" },
      refreshAttempts: 0,
      setTimeout: (fn, delay) => {
        assert.equal(delay, 2000);
        scheduled = fn;
        return 1;
      },
      clearTimeout: () => {
        cleared = true;
      },
      setRefreshAttempts: (fn) => {
        attempts = fn(attempts);
      },
      refetch: () => {
        reads++;
      },
    };
    const run = () => vm.runInNewContext(`(function(){${effect}})()`, state);
    const cleanup = run();
    scheduled();
    cleanup();
    assert.equal(reads, 1);
    assert.equal(attempts, 1);
    assert.equal(cleared, true);
    for (const changes of [
      { refreshAttempts: 3 },
      { waitingForCreated: false },
      { isFetching: true },
      { allowed: false },
      { ready: "b" },
      { filters: { viewType: "chart" } },
    ]) {
      scheduled = undefined;
      vm.runInNewContext(`(function(){${effect}})()`, { ...state, ...changes });
      assert.equal(scheduled, undefined);
    }
  },
);
console.log(`${checks} adjustment/refresh regression groups passed.`);
