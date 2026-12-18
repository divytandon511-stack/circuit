import { test, expect } from "@playwright/test";
test("configure, replay, compare, persist and export", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#studio");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Run simulation")).toBeEnabled();
  await button("Pin baseline").click();
  await page.locator(".block").filter({ hasText: "API 02" }).click();
  await button("Take offline").click();
  await expect(button("Run simulation")).toBeEnabled();
  await button("Compare").click();
  await expect(page.locator("table")).toContainText("Pinned");
  await page.keyboard.press("Escape");
  await button("Run simulation").click();
  await expect(button("Pause")).toBeVisible();
  await page.waitForTimeout(900);
  await button("Pause").click();
  await expect(button("Resume")).toBeVisible();
  await page.reload();
  await expect(page.locator(".block.down")).toHaveCount(1);
  await page.locator(".project").click();
  await button("Job pipeline").click();
  await expect(page.locator(".block")).toHaveCount(5);
  const pending = page.waitForEvent("download");
  await button("Export").click();
  const file = await pending;
  await page.locator(".project").click();
  await button("Blank canvas").click();
  await expect(page.locator(".block")).toHaveCount(1);
  await page.locator(".project").click();
  await page.locator("input[type=file]").setInputFiles(await file.path());
  await expect(page.locator(".block")).toHaveCount(5);
  await page.locator(".library button").filter({ hasText: "Cache" }).click();
  await expect(page.locator(".block")).toHaveCount(6);
  await expect(page.locator(".msg")).toBeVisible();
  await page.getByTitle("Undo", { exact: true }).click();
  await expect(page.locator(".block")).toHaveCount(5);
  expect(errors).toEqual([]);
});
test("connect nodes and delete link", async ({ page }) => {
  await page.goto("/#studio");
  await page.locator(".project").click();
  await page.getByText("Blank canvas").click();
  await page.locator(".library button").filter({ hasText: "Database" }).click();
  await page.waitForTimeout(600);
  const start = await page.locator(".source").first().boundingBox();
  const end = await page.locator(".target").first().boundingBox();
  await page.mouse.move(start!.x + 3, start!.y + 3);
  await page.mouse.down();
  await page.mouse.move(end!.x + 3, end!.y + 3, { steps: 15 });
  await page.mouse.up();
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await page
    .locator(".react-flow__edge-interaction")
    .first()
    .click({ force: true });
  await page.getByText("Remove link").click({ timeout: 3000 });
  await expect(page.locator(".react-flow__edge")).toHaveCount(0);
});
test("snapshots restore a project after switching templates", async ({
  page,
}) => {
  await page.goto("/#studio");
  await page.locator(".project").click();
  await page.getByText("Save snapshot").click();
  await page.getByText("Blank canvas").click();
  await page.reload();
  await page.locator(".project").click();
  await page.getByText(/Catalog · 6 nodes/).click();
  await expect(page.locator(".block")).toHaveCount(6);
  await expect(page.locator(".primary")).toBeEnabled();
});
test("landing demo, guided labs and trace viewer", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Take API 02 offline").click();
  await expect(page.locator(".numbers")).toContainText("3,071");
  await page.getByText("Restore API 02").click();
  await expect(page.locator(".numbers")).toContainText("10,671");
  for (const [i, k, v] of [
    [0, "Workers", "4"],
    [1, "LRU entries", "128"],
    [2, "Replicas", "3"],
  ] as const) {
    await page.locator('a[href="#lab' + i + '"]').click();
    await expect(page.locator(".mission")).toContainText("rejected");
    const input = page.getByLabel(k, { exact: true });
    await input.fill(v);
    await input.press("Enter");
    await expect(page.locator(".mission")).toContainText("Solved");
    await page.getByRole("button", { name: "Traces" }).click();
    await expect(page.locator(".paths section")).toContainText("arrival");
    await page.keyboard.press("Escape");
    await page.getByText("All challenges").click();
  }
  expect(
    await page.evaluate(() => localStorage.getItem("circuit-v1")),
  ).toBeNull();
});
