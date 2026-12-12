import axe from "axe-core";
import { expect as see, type Page } from "@playwright/test";
import { expect } from "vitest";

export async function scan(page:Page, screen:string) {
  if (!await page.evaluate(()=>"axe" in window)) await page.evaluate(axe.source);
  const issues = await page.evaluate(async () => {
    const api = (window as Window & {axe?:typeof axe}).axe;
    if (!api) throw Error("Accessibility checks unavailable");
    const {violations} = await api.run(document, {
      runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]},
      resultTypes:["violations"]
    });
    return violations.flatMap(v=>v.nodes.map(n=>({rule:v.id,target:n.target,message:n.failureSummary})));
  });
  expect.soft(issues,screen).toEqual([]);
}

export async function layout(page:Page, screen:string) {
  const problems = await page.evaluate(() => {
    const faults:string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) faults.push("document overflow");
    for (const item of document.querySelectorAll<HTMLElement>(
      "button, input, select, textarea, h1, h2, .grant-name, .grant-state, [data-verdict], [data-grant], .lead, .caption"
    )) {
      const rect = item.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const name = item.getAttribute("aria-label") ?? item.innerText.slice(0,28);
      if (rect.left < -1 || rect.right > innerWidth + 1) faults.push(name + " offscreen");
      if (item.scrollWidth > item.clientWidth + 2 && !item.matches("input, select, textarea"))
        faults.push(name + " clipped");
      if (parseFloat(getComputedStyle(item).fontSize) < 13) faults.push(name + " small");
      if (item.matches("button") && (rect.height < 32 || rect.width < 32)) faults.push(name + " small target");
    }
    return faults;
  });
  expect.soft(problems,screen).toEqual([]);
}

export async function evidence(page:Page, label:string, content:RegExp) {
  const trigger = page.getByRole("button",{name:label,exact:true});
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await see(dialog).toBeVisible();
  await see(dialog).toContainText(content);
  await see(dialog.getByRole("button",{name:"Close",exact:true})).toBeFocused();
  await page.keyboard.press("Escape");
  await see(dialog).toHaveCount(0);
  await see(trigger).toBeFocused();
}
