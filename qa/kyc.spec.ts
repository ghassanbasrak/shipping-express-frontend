import { expect, test, type Page } from "@playwright/test";

const dbKey = "ashamco-demo-data-v1";
const identityKey = "ashamco-demo-identity";
type KycRow = Record<string, unknown> & { type: string; status: string };

test.beforeEach(async ({ page, locale }) => {
  await page.addInitScript(
    (language) => localStorage.setItem("my-language", language),
    locale!,
  );
  await page.route(/^https:/, (route) => route.abort());
});

/** Opens the app once so the demo database exists, then optionally drops seeded KYC records. */
async function openAs(
  page: Page,
  identity: "merchant" | "affiliate" | "admin",
  path: string,
  options: {
    unverified?: boolean;
    seed?: KycRow[];
    clearPendingAffiliateWithdrawals?: boolean;
  } = {},
) {
  // Applied once per tab so a later identity switch inside a test is not overwritten on reload.
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("qa-identity-applied")) return;
      sessionStorage.setItem("qa-identity-applied", "1");
      localStorage.setItem(key, value);
    },
    [identityKey, identity],
  );
  await page.goto("/home", { waitUntil: "domcontentloaded" });
  await page.waitForFunction((key) => !!localStorage.getItem(key), dbKey);
  await page.evaluate(
    ([key, unverified, seed, clearPending]) => {
      const db = JSON.parse(localStorage.getItem(key as string)!);
      if (unverified)
        db.requests = db.requests.filter(
          (r: KycRow) => r.type !== "authorization",
        );
      if (clearPending)
        db.requests = db.requests.filter(
          (r: KycRow) =>
            !(r.type === "affiliateWithdraw" && r.status === "pending"),
        );
      db.requests.unshift(...(seed as KycRow[]));
      localStorage.setItem(key as string, JSON.stringify(db));
    },
    [
      dbKey,
      options.unverified ?? false,
      options.seed ?? [],
      options.clearPendingAffiliateWithdrawals ?? false,
    ] as const,
  );
  await page.goto(path, { waitUntil: "domcontentloaded" });
}
const kycRows = (page: Page) =>
  page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)!).requests.filter(
        (r: { type: string }) => r.type === "authorization",
      ) as KycRow[],
    dbKey,
  );
const pdf = {
  name: "document.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4 demo"),
};

test("unverified merchant sees the persistent alert on other pages and Verify opens the form", async ({
  page,
}) => {
  await openAs(page, "merchant", "/home", { unverified: true });
  await expect(page.getByTestId("kyc-alert")).toBeVisible();
  await page.goto("/withdraw-requests/all", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("kyc-alert")).toBeVisible();
  await page.getByTestId("kyc-verify").click();
  await expect(page.getByTestId("kyc-submit")).toBeVisible();
  await expect(page.getByTestId("kyc-national-address-disabled")).toBeDisabled();
  await expect(page.getByTestId("kyc-iban-certificate-disabled")).toBeDisabled();
});

test("approved merchant sees no alert", async ({ page }) => {
  await openAs(page, "merchant", "/home");
  await expect(page.getByTestId("kyc-alert")).toHaveCount(0);
});

test("company submission sends only supported fields and the alert switches to under review", async ({
  page,
}) => {
  await openAs(page, "merchant", "/home", { unverified: true });
  await page.getByTestId("kyc-verify").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").first().click();
  await page.getByRole("option").nth(1).click(); // company
  await dialog.getByTestId("kyc-crNumber").fill("1010123456");
  await dialog.getByTestId("kyc-taxNumber").fill("300000000000003");
  // An uploaded file replaces its input with a preview, so the next empty input is always first.
  const files = dialog.locator('input[type="file"]');
  await expect(files).toHaveCount(2);
  await files.first().setInputFiles(pdf);
  await expect(files).toHaveCount(1);
  await files.first().setInputFiles(pdf);
  await expect(files).toHaveCount(0);
  await page.getByTestId("kyc-submit").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("kyc-alert")).toBeVisible();
  await expect(page.getByTestId("kyc-verify")).toHaveCount(0);
  const [row] = await kycRows(page);
  expect(row).toMatchObject({
    type: "authorization",
    userType: "company",
    crNumber: "1010123456",
    taxNumber: "300000000000003",
    status: "pending",
  });
  expect(Object.keys(row).filter((key) => /iban|address/i.test(key))).toEqual(
    [],
  );
});

test("missing required documents keep the form open with the entered values and send nothing", async ({
  page,
}) => {
  await openAs(page, "merchant", "/home", { unverified: true });
  await page.getByTestId("kyc-verify").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").first().click();
  await page.getByRole("option").nth(0).click(); // individual
  await dialog.getByTestId("kyc-name").fill("Sara Trader");
  await page.getByTestId("kyc-submit").click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("kyc-name")).toHaveValue("Sara Trader");
  expect(await kycRows(page)).toHaveLength(0);
});

test("unverified merchant cannot start a withdrawal from the list button or the direct address", async ({
  page,
}) => {
  await openAs(page, "merchant", "/withdraw-requests/all", {
    unverified: true,
  });
  await page.getByTestId("add-withdraw-request").click();
  await expect(page).toHaveURL(/\/withdraw-requests\/all$/);
  await expect(page.getByTestId("kyc-submit")).toBeVisible();
  await page.goto("/withdraw-requests/all/new", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByTestId("kyc-gate")).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
});

test("a pending verification keeps the withdrawal form closed", async ({
  page,
}) => {
  await openAs(page, "merchant", "/withdraw-requests/all/new", {
    unverified: true,
    seed: [
      {
        id: "qa-kyc-pending",
        type: "authorization",
        status: "pending",
        userId: "demo-merchant",
        userType: "individual",
        createdAt: new Date().toISOString(),
      },
    ],
  });
  await expect(page.getByTestId("kyc-gate")).toBeVisible();
  await expect(page.getByTestId("kyc-verify")).toHaveCount(0);
});

test("administrator approves a pending verification and the merchant can then open the withdrawal form", async ({
  page,
}) => {
  const seed = {
    id: "qa-kyc-review",
    type: "authorization",
    status: "pending",
    userId: "demo-merchant",
    userType: "individual",
    identityUrl: "https://files.example.test/id.pdf",
    createdAt: new Date().toISOString(),
  };
  await openAs(page, "admin", "/kyc-requests/all", {
    unverified: true,
    seed: [seed],
  });
  await expect(page.locator('[role="row"][data-id]').first()).toBeVisible();
  await page.getByRole("button", { name: /Approve|قبول/ }).first().click();
  await page.getByTestId("kyc-decision-submit").click();
  await expect(page.getByTestId("kyc-decision-submit")).toHaveCount(0);
  expect((await kycRows(page))[0]).toMatchObject({ status: "approved" });
  await page.evaluate(
    (key) => localStorage.setItem(key, "merchant"),
    identityKey,
  );
  await page.goto("/withdraw-requests/all/new", {
    waitUntil: "domcontentloaded",
  });
  // The withdrawal form itself must be reachable (not just "no gate", which admins also see).
  await expect(page.locator('[data-testid^="send-withdraw-"]').first()).toBeVisible();
  await expect(page.getByTestId("kyc-gate")).toHaveCount(0);
});

test("administrator sees pending verifications in Needs attention and the link opens only the pending requests", async ({
  page,
}) => {
  const base = {
    type: "authorization",
    userId: "demo-merchant",
    userType: "individual",
    createdAt: new Date().toISOString(),
  };
  await openAs(page, "admin", "/dashboard", {
    unverified: true,
    seed: [
      { ...base, id: "qa-kyc-attn-pending", status: "pending" },
      { ...base, id: "qa-kyc-attn-approved", status: "approved" },
    ],
  });
  await expect(page.getByTestId("attention-merchants_need_approval")).toHaveText("1");
  await page.getByTestId("attention-row-merchants_need_approval").getByRole("link").click();
  await expect(page).toHaveURL(/\/kyc-requests\/all\?status=pending$/);
  await expect(page.locator('[role="row"][data-id]')).toHaveCount(1);
  await expect(page.locator('[role="row"][data-id="qa-kyc-attn-pending"]')).toBeVisible();
});

test("administrator rejection keeps the merchant blocked and offers to verify again", async ({
  page,
}) => {
  await openAs(page, "admin", "/kyc-requests/all", {
    unverified: true,
    seed: [
      {
        id: "qa-kyc-reject",
        type: "authorization",
        status: "pending",
        userId: "demo-merchant",
        userType: "individual",
        createdAt: new Date().toISOString(),
      },
    ],
  });
  await expect(page.locator('[role="row"][data-id]').first()).toBeVisible();
  await page.getByRole("button", { name: /Reject|رفض/ }).first().click();
  await page.getByTestId("kyc-decision-submit").click();
  await expect(page.getByTestId("kyc-decision-submit")).toHaveCount(0);
  expect((await kycRows(page))[0]).toMatchObject({ status: "rejected" });
  await page.evaluate(
    (key) => localStorage.setItem(key, "merchant"),
    identityKey,
  );
  await page.goto("/withdraw-requests/all/new", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByTestId("kyc-gate")).toBeVisible();
});

test("affiliate withdrawals are not blocked by merchant verification", async ({
  page,
}) => {
  await openAs(page, "affiliate", "/affiliate-withdraw-requests/all", {
    unverified: true,
    clearPendingAffiliateWithdrawals: true,
  });
  await page.getByTestId("add-affiliate-withdraw-request").click();
  await expect(page).toHaveURL(/\/affiliate-withdraw-requests\/all\/new$/);
  await expect(page.getByTestId("kyc-gate")).toHaveCount(0);
});

test("every review action of a pending request is fully on screen and opens its dialog", async ({
  page,
}) => {
  const seed = {
    id: "qa-kyc-layout",
    type: "authorization",
    status: "pending",
    userId: "demo-merchant",
    userType: "individual",
    identityUrl: "https://files.example.test/id.pdf",
    createdAt: new Date().toISOString(),
  };
  // Refuse and Accept are inline; the third action lives in the row's overflow menu.
  const actions = [
    { name: /Refuse|Reject|رفض/, viaMenu: false },
    { name: /Approve|Accept|قبول/, viaMenu: false },
    { name: /View documents|عرض المستندات/, viaMenu: true },
  ];
  await openAs(page, "admin", "/kyc-requests/all", {
    unverified: true,
    seed: [seed],
  });
  for (const action of actions) {
    const row = page.locator('[role="row"][data-id="qa-kyc-layout"]');
    await expect(row).toBeVisible();
    const button = row.getByRole("button", {
      name: action.viaMenu ? /More|المزيد/ : action.name,
    });
    await expect(button).toBeVisible();
    // Fully inside the viewport and inside the grid: not clipped at either edge.
    const box = (await button.boundingBox())!;
    const grid = (await page.locator('[role="grid"]').boundingBox())!;
    const width = page.viewportSize()!.width;
    expect(box.x).toBeGreaterThanOrEqual(Math.max(0, grid.x) - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(
      Math.min(width, grid.x + grid.width) + 1,
    );
    await button.click();
    if (action.viaMenu)
      // The shared table menu renders its items with role="button".
      await page
        .getByRole("menu")
        .getByRole("button", { name: action.name })
        .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.reload({ waitUntil: "domcontentloaded" });
  }
});
