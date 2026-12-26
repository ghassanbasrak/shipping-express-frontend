// Unit tests for the merchant KYC pure logic (state derivation, schema, payload, review rule).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("../node_modules/typescript");

function load(file, imports) {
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
      URL,
      require: (name) => {
        if (name in imports) return imports[name];
        throw Error(`unmocked import ${name} from ${file}`);
      },
    },
  );
  return exports;
}
const base = "src/app/main/kyc-app/";
const permissions = {
  hasOperationPermission: (_feature, _op, user) => user?.role !== "guest",
};
const utils = load(base + "Utils.ts", {
  "src/app/auth/permissions": permissions,
});
const validations = load("src/app/main/utils/validations.ts", {
  "src/i18n": { default: { t: (key) => key } },
  zod: require("../node_modules/zod"),
  validator: require("../node_modules/validator"),
});
const loadSchemaModule = (isDemoMode) =>
  load(base + "models/KycSchema.ts", {
    zod: require("../node_modules/zod"),
    "src/app/main/utils/validations": validations,
    "src/app/demo/demoMode": { isDemoMode },
    "../Utils": utils,
  });
const schemaModule = loadSchemaModule(false);
const t = (key) => key;
const url = (name) => `https://files.example.test/${name}.pdf`;
const request = (overrides) => ({
  id: "r1",
  type: "authorization",
  status: "pending",
  userId: "merchant-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

test("state is none when the merchant has no submissions", () => {
  assert.equal(utils.resolveKycState([], "merchant-1"), "none");
  assert.equal(utils.resolveKycState(undefined, "merchant-1"), "none");
});
test("state is pending when the newest submission is pending", () => {
  assert.equal(
    utils.resolveKycState([request({ status: "pending" })], "merchant-1"),
    "pending",
  );
});
test("state is rejected when the newest submission is rejected", () => {
  assert.equal(
    utils.resolveKycState([request({ status: "rejected" })], "merchant-1"),
    "rejected",
  );
});
test("the newest submission decides between pending and rejected", () => {
  const older = request({
    id: "a",
    status: "rejected",
    createdAt: "2026-01-01T00:00:00.000Z",
  });
  const newer = request({
    id: "b",
    status: "pending",
    createdAt: "2026-02-01T00:00:00.000Z",
  });
  assert.equal(utils.resolveKycState([older, newer], "merchant-1"), "pending");
});
test("approval wins over a newer pending resubmission", () => {
  const approved = request({
    id: "a",
    status: "approved",
    createdAt: "2026-01-01T00:00:00.000Z",
  });
  const newer = request({
    id: "b",
    status: "pending",
    createdAt: "2026-03-01T00:00:00.000Z",
  });
  assert.equal(
    utils.resolveKycState([newer, approved], "merchant-1"),
    "approved",
  );
});
test("another merchant's approved record is ignored", () => {
  const foreign = request({ status: "approved", userId: "someone-else" });
  assert.equal(utils.resolveKycState([foreign], "merchant-1"), "none");
});
test("non-authorization requests are ignored", () => {
  assert.equal(
    utils.resolveKycState(
      [request({ type: "withdrew", status: "approved" })],
      "merchant-1",
    ),
    "none",
  );
});
test("a record without an owner is trusted as the merchant's own (backend-scoped)", () => {
  assert.equal(
    utils.resolveKycState(
      [request({ userId: undefined, status: "approved" })],
      "merchant-1",
    ),
    "approved",
  );
});

test("only administrators can review, and only pending submissions", () => {
  assert.equal(utils.canReviewKyc({ role: "admin" }, "pending"), true);
  assert.equal(utils.canReviewKyc({ role: "admin" }, "approved"), false);
  assert.equal(utils.canReviewKyc({ role: "employee" }, "pending"), false);
  assert.equal(utils.canReviewKyc({ role: "user" }, "pending"), false);
});
test("a status deep link opens the list filtered, and unknown values mean all", () => {
  assert.equal(utils.toKycStatusFilter("pending"), "pending");
  assert.equal(utils.toKycStatusFilter("approved"), "approved");
  assert.equal(utils.toKycStatusFilter("rejected"), "rejected");
  for (const value of [
    undefined,
    null,
    "",
    "all",
    "PENDING",
    "bogus",
    "pending,approved",
  ])
    assert.equal(utils.toKycStatusFilter(value), "all", String(value));
});
test("only merchants are gated by KYC", () => {
  assert.equal(utils.requiresKyc({ role: "user" }), true);
  assert.equal(utils.requiresKyc({ role: "admin" }), false);
  assert.equal(utils.requiresKyc(null), false);
});

const schema = schemaModule.kycSchema(t);
const valid = (values) =>
  schema.safeParse({ ...schemaModule.kycDefaultValues, ...values });
const failedFields = (values) =>
  valid(values)
    .error?.issues.map((issue) => issue.path[0])
    .sort() ?? [];

test("an account type is required", () => {
  assert.deepEqual(failedFields({ userType: "" }), ["userType"]);
});
test("individual requires an identity document", () => {
  assert.deepEqual(failedFields({ userType: "individual" }), ["identityUrl"]);
  assert.equal(
    valid({ userType: "individual", identityUrl: url("id") }).success,
    true,
  );
});
test("company requires register, tax number and both documents", () => {
  assert.deepEqual(failedFields({ userType: "company" }), [
    "crNumber",
    "crUrl",
    "taxCertificateUrl",
    "taxNumber",
  ]);
  assert.equal(
    valid({
      userType: "company",
      crNumber: "1010",
      crUrl: url("cr"),
      taxNumber: "300000000000003",
      taxCertificateUrl: url("tax"),
    }).success,
    true,
  );
});
test("small store requires only the freelance document", () => {
  assert.deepEqual(failedFields({ userType: "smallStore" }), [
    "freelanceDocumentUrl",
  ]);
});
test("other requires notes", () => {
  assert.deepEqual(failedFields({ userType: "other" }), ["notes"]);
  assert.equal(
    valid({ userType: "other", notes: "Sole trader" }).success,
    true,
  );
});
test("a required document must be a URL", () => {
  assert.deepEqual(
    failedFields({ userType: "individual", identityUrl: "not a url" }),
    ["identityUrl"],
  );
});

test("the payload only carries fields supported for the account type", () => {
  const payload = schemaModule.toKycPayload({
    ...schemaModule.kycDefaultValues,
    userType: "individual",
    name: " Sara ",
    identityUrl: url("id"),
    crNumber: "ignored-for-individuals",
    crUrl: url("ignored"),
  });
  // JSON round-trip: payloads come from a separate vm realm.
  assert.deepEqual(JSON.parse(JSON.stringify(payload)), {
    type: "authorization",
    userType: "individual",
    name: "Sara",
    identityUrl: url("id"),
  });
});
test("company payload omits empty optional fields", () => {
  const payload = schemaModule.toKycPayload({
    ...schemaModule.kycDefaultValues,
    userType: "company",
    crNumber: "1010",
    crUrl: url("cr"),
    taxNumber: "300",
    taxCertificateUrl: url("tax"),
  });
  assert.deepEqual(Object.keys(payload).sort(), [
    "crNumber",
    "crUrl",
    "taxCertificateUrl",
    "taxNumber",
    "type",
    "userType",
  ]);
});
test("shared KYC fields use their native contract for every account type", () => {
  for (const userType of Object.values(utils.kycUserTypes)) {
    const payload = schemaModule.toKycPayload({
      ...schemaModule.kycDefaultValues,
      userType,
      ibanCertificateUrl: url("iban"),
      nationalShortAddress: " rrrd2929 ",
      notes: "n",
    });
    assert.equal(payload.ibanCertificateUrl, url("iban"));
    assert.equal(payload.nationalShortAddress, "RRRD2929");
    assert.equal(payload.description, undefined);
  }
});
test("optional shared fields reject unsafe URLs and malformed short addresses", () => {
  assert.ok(
    failedFields({
      userType: "other",
      notes: "n",
      ibanCertificateUrl: "javascript:alert(1)",
    }).includes("ibanCertificateUrl"),
  );
  assert.ok(
    failedFields({
      userType: "other",
      notes: "n",
      nationalShortAddress: "123",
    }).includes("nationalShortAddress"),
  );
});

test("only http(s) document URLs may be rendered as links", () => {
  assert.equal(
    utils.safeHttpUrl("https://files.example.test/a.pdf"),
    "https://files.example.test/a.pdf",
  );
  assert.equal(
    utils.safeHttpUrl("http://files.example.test/a.pdf"),
    "http://files.example.test/a.pdf",
  );
  for (const unsafe of [
    "javascript:alert(1)",
    "data:text/html,<script>1</script>",
    "vbscript:x",
    "not a url",
    "",
    undefined,
    null,
  ])
    assert.equal(utils.safeHttpUrl(unsafe), undefined, String(unsafe));
});
test("a required document with a non-http scheme is rejected by the form", () => {
  assert.deepEqual(
    failedFields({
      userType: "individual",
      identityUrl: "javascript:alert(1)",
    }),
    ["identityUrl"],
  );
  assert.deepEqual(
    failedFields({ userType: "individual", identityUrl: "data:text/html,x" }),
    ["identityUrl"],
  );
});
test("document links: production accepts only http(s); demo additionally accepts data: uploads", () => {
  const failedIn = (isDemo, identityUrl) =>
    loadSchemaModule(isDemo)
      .kycSchema(t)
      .safeParse({
        ...schemaModule.kycDefaultValues,
        userType: "individual",
        identityUrl,
      })
      .error?.issues.map((issue) => issue.path[0]) ?? [];
  const accepted = [
    "https://files.example.test/a.pdf",
    "http://files.example.test/a.pdf",
  ];
  const demoOnly = [
    "data:application/pdf;base64,AAAA",
    "data:image/png;base64,AAAA",
  ];
  const never = [
    "javascript:alert(1)",
    "vbscript:x",
    "data:text/html,<script>1</script>x",
    "ftp://files.example.test/a.pdf",
    "not a url",
    "",
    "   ",
  ];
  for (const isDemo of [false, true]) {
    for (const url of accepted)
      assert.deepEqual(failedIn(isDemo, url), [], `${isDemo} ${url}`);
    for (const url of never)
      assert.deepEqual(
        failedIn(isDemo, url),
        ["identityUrl"],
        `${isDemo} ${url}`,
      );
  }
  for (const url of demoOnly) {
    assert.deepEqual(
      failedIn(false, url),
      ["identityUrl"],
      `production must reject ${url}`,
    );
    assert.deepEqual(failedIn(true, url), [], `demo accepts ${url}`);
  }
});
test("an unselected account type reports the localized required message", () => {
  const result = valid({ userType: "" });
  assert.equal(result.error.issues[0].message, "REQUIRED_FIELD");
});
