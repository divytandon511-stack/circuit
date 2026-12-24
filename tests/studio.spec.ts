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
  const source = page.locator(".react-flow__handle.source").first();
  const target = page.locator(".react-flow__handle.target").first();
  await expect(target).toBeVisible();
  await page.waitForFunction(async () => {
    const element = document.querySelector(
      ".react-flow__viewport",
    ) as HTMLElement;
    const transform = element.style.transform;
    await new Promise((resolve) => setTimeout(resolve, 350));
    return transform === element.style.transform;
  });
  await source.hover();
  await page.mouse.down();
  const end = await target.boundingBox();
  await page.mouse.move(end!.x + end!.width / 2, end!.y + end!.height / 2, {
    steps: 24,
  });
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
test("share round trip isolates edits and invalid links", async ({ page }) => {
  await page.goto("/#studio");
  await expect(page.locator("header .primary")).toBeEnabled();
  await page.locator(".block").filter({ hasText: "Gateway" }).click();
  await page.getByText("Take offline").click();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.locator("article")).toContainText("P50 N/A");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const link = page.getByLabel("Architecture link");
  await expect(link).toBeVisible();
  const url = await link.inputValue();
  await page.goto(url);
  await expect(page.locator(".block.down")).toHaveCount(1);
  await page.locator(".block.down").click();
  await page.getByText("Bring online").click();
  await expect(page.locator(".block.down")).toHaveCount(0);
  await page.goto("/#v1=bad");
  await expect(page.getByText("Link unavailable")).toBeVisible();
  await page.goto("/#studio");
  await expect(page.locator(".block.down")).toHaveCount(1);
});
test("corrupt workspace recovery and malformed import", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".launch")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("circuit-v1", "{broken"));
  await page.goto("/#studio");
  await expect(page.locator(".block")).toHaveCount(6);
  await page.locator(".project").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"nodes":[]}'),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Unsupported" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".block")).toHaveCount(6);
});
test("keyboard links, focus return and responsive layouts", async ({
  page,
}) => {
  await page.goto("/#studio");
  const share = page.getByRole("button", { name: "Share", exact: true });
  await share.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Close dialog")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(share).toBeFocused();
  await page.locator(".connections summary").focus();
  await page.keyboard.press("Enter");
  await page.getByText("Unlink Gateway").click();
  await page.getByLabel("Link to").selectOption({ label: "Gateway" });
  await expect(page.locator("header .primary")).toBeEnabled();
  for (const width of [390, 768, 1024]) {
    await page.setViewportSize({ width, height: 840 });
    await expect(page.locator("header .primary")).toBeInViewport();
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
test("field trials preserve measured outcomes and isolate studio edits", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Field test", exact: true }).click();
  const table = page.locator("tbody");
  await expect(table.locator("tr")).toHaveCount(3);
  const original = await table.textContent();
  const slider = page.getByLabel("Service time");
  await slider.fill("30");
  await expect(page.locator(".evidence label")).toContainText("30 ms");
  expect(await table.textContent()).toBe(original);
  await page.getByText("Explore in studio").click();
  await expect(page.locator("header .primary")).toBeEnabled();
  await expect(page.locator(".block")).toHaveCount(2);
  await expect(page.locator(".block").last()).toContainText("30 ms");
  expect(
    await page.evaluate(() => localStorage.getItem("circuit-v1")),
  ).toBeNull();
  await page.getByText("← Field test").click();
  await page.getByRole("button", { name: /Second connection/ }).click();
  await expect(page.locator(".comparison")).toContainText(
    "2 active connections",
  );
});
