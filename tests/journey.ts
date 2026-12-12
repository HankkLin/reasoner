import { expect as see, type Page } from "@playwright/test";

export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  return errors;
}

export async function creatorJourney(page: Page, url: string, options: {
  typed?: string; verified?: boolean; delay?: number; fits?: boolean; beforeConfirm?: () => Promise<void>
} = {}) {
  const started = performance.now();
  page.setDefaultTimeout(5000);
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const typed = options.typed ?? "After Pro expires, revoke all Pro access. Preserve independently purchased access.";
  await page.goto(url);
  if (options.fits) await see(page.getByRole("button", { name: "Review rule" })).toBeInViewport({ ratio: 1 });
  const editor = page.getByRole("textbox", {name:"Proposed rule"});
  await editor.clear();
  // Keep the five-second interaction budget in addition to the scripted
  // keystroke delays. The end-to-end stopwatch includes every keystroke.
  const delay = options.delay ?? 1;
  await editor.pressSequentially(typed, { delay, timeout: 5000 + typed.length * delay });
  await see(editor).toHaveValue(typed);
  await click("Review rule");
  await see(page.locator("main")).toContainText(typed);
  await see(page.getByLabel("At expiry")).toHaveValue("associated");
  await options.beforeConfirm?.();
  if (options.fits) await see(page.getByRole("button", { name: "Confirm and replay" })).toBeInViewport({ratio:1});
  await click("Confirm and replay");
  const lifetime = page.locator('[data-grant="Lifetime → Course"]');
  await see(lifetime).toHaveAttribute("data-state", "active");
  await click("Next step");
  await click("Next step");
  await see(page.locator("[data-summary]")).toContainText("paid period");
  await click("Next step");
  await see(lifetime).toHaveAttribute("data-state", "lost");
  await see(page.locator("[data-verdict]")).toHaveText("Conflict");
  await see(page.locator("[data-summary]")).toContainText("Lifetime");
  await click("Repair rule");
  await see(page.locator("[data-verdict]")).toHaveText(options.verified === false ? "Possible" : "Verified");
  await see(lifetime).toHaveAttribute("data-state", "active");
  await see(page.locator('[data-grant="Pro → Chat"]')).toHaveAttribute("data-state", "ended");
  await see(page.locator("[data-summary]")).toContainText("Course");
  await see(page.locator("[data-summary]")).toContainText("Chat");
  if (options.verified === false) {
    await see(page.locator("main")).not.toContainText("Verified");
    await see(page.locator(".scope")).toContainText("unavailable");
    await see(page.getByRole("button", {name: "View proof"})).toHaveCount(0);
  } else {
    await click("View proof");
    await see(page.getByRole("dialog")).toContainText("one user");
    await see(page.getByRole("dialog")).toContainText("billing");
    await page.keyboard.press("Escape");
  }
  return Math.round(performance.now() - started);
}
