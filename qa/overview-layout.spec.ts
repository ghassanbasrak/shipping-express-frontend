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
