import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("WCAG A and AA automated checks", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium");
  for (const path of ["/", "/#studio", "/#lab0", "/#evidence"]) {
    await page.goto(path);
    if (path !== "/" && path !== "/#evidence")
      await expect(page.locator("header .primary")).toBeEnabled();
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(scan.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  }
});
