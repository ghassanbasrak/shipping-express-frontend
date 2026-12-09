import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, locale }) => {
  await page.addInitScript(
    ([language]) => {
      localStorage.setItem("my-language", language);
      localStorage.setItem("ashamco-demo-identity", "admin");
    },
    [locale!],
  );
  await page.route(/^https:/, (route) => route.abort());
});

test("revenue amount and currency code never split inside a word on any screen", async ({
  page,
}) => {
  await page.goto("/home", { waitUntil: "domcontentloaded" });
  const card = page.getByTestId("metric-revenue");
  const value = card.getByText(/SAR/).first();
  await expect(value).toBeVisible();
  // The currency code ("SAR") must stay on one line: the first and last letters
  // share a top edge. A mid-code break puts them on different lines.
  const codeIsBroken = await value.evaluate((el) => {
    const node = [...el.childNodes].find(
      (child) => child.nodeType === Node.TEXT_NODE && /SAR/.test(child.textContent ?? ""),
    ) as Text;
    const start = node.data.indexOf("SAR");
    const top = (offset: number) => {
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset + 1);
      return Math.round(range.getBoundingClientRect().top);
    };
    return top(start) !== top(start + 2);
  });
  expect(codeIsBroken).toBe(false);
  // The value stays inside its card.
  const cardBox = (await card.boundingBox())!;
  const box = (await value.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(cardBox.x - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
});

test("Needs attention rows give the label the full line on phones so words never stack", async ({
  page,
}) => {
  await page.goto("/home", { waitUntil: "domcontentloaded" });
  const row = page.getByTestId("attention-row-merchants_need_approval");
  await expect(row).toBeVisible();
  const viewport = page.viewportSize()!;
  test.skip(viewport.width > 600, "Stacked layout applies to phone widths only");
  const label = row.locator(".ov-attention-label");
  const rowBox = (await row.boundingBox())!;
  const labelBox = (await label.boundingBox())!;
  expect(labelBox.width).toBeGreaterThanOrEqual(rowBox.width - 2);
  // The title is not squeezed into a narrow column (more than ~3 lines tall).
  const title = label.locator("span > span").first();
  expect((await title.boundingBox())!.height).toBeLessThan(60);
});
