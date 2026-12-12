import { test, expect, beforeAll, afterAll } from "vitest";
import { expect as see, type Browser, type Page } from "@playwright/test";
import { join } from "node:path";
import { openBrowser, testPreview } from "./support.ts";
import { trackErrors } from "./journey.ts";
import { layout, scan, evidence } from "./accessibility.ts";

let browser:Browser;
let pair:Awaited<ReturnType<typeof testPreview>>;
const sizes = [[1440,900],[1366,768],[1280,720],[390,844]] as const;
beforeAll(async()=>{
  pair=await testPreview();
  browser=await openBrowser();
  console.log("Private visual audit",pair.data);
});
afterAll(async()=>{ await browser?.close(); await pair?.stop(); });

const button = (page:Page,name:string)=>page.getByRole("button",{name,exact:true});
async function start(page:Page) {
  await page.goto(pair.url);
  page.setDefaultTimeout(4000);
  await see(page.getByText("Connected",{exact:true})).toBeAttached();
}

test.each(sizes)("visible controls, readable evidence and no overflow at %d x %d",async(width,height)=>{
  const page = await browser.newPage({viewport:{width,height}});
  const errors = trackErrors(page);
  const check = async (name:string) => {
    await layout(page,name+" at "+width);
    await page.screenshot({fullPage:true,path:join(pair.data,width+"-"+name+".png")});
  };
  const click = (name:string) => button(page,name).click();
  try {
    await start(page);
    await check("entry");
    await evidence(page,"Why this matters",/Lifetime and Pro/);
    await click("Review rule");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await check("confirm");
    await click("Confirm and replay");
    await see(page.locator("[aria-current=step]")).toHaveText(/Buy Lifetime/);
    for (const [name,content] of [["first",/Buy Lifetime/],["overlap",/Buy Pro/],["cancel",/Stop Pro renewal/],["expiry",/Pro expires/]] as const) {
      if (name !== "first") await click("Next step");
      await check(name);
      await evidence(page,"See evidence",content);
    }
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await check("repaired");
    await evidence(page,"See evidence",/only grants belonging/);
    await evidence(page,"View proof",/revokeIdempotent/);
    await click("Examples");
    await check("gallery");
    if (width>=1280) await see(page.locator(".gallery button").last()).toBeInViewport({ratio:1,timeout:700});
    await page.getByRole("button",{name:/Graduation plan/}).click();
    await see(page.locator("[data-earliest]")).toHaveText("Spring 2028");
    await check("degree");
    await evidence(page,"Why this date",/Prerequisites/);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
});

test("the input guide explains the built-in question and scope without replacing typed text",async()=>{
  const page=await browser.newPage({viewport:{width:360,height:740}});
  try {
    await start(page);
    const editor=page.getByRole("textbox",{name:"Proposed rule"});
    const draft="When Silver expires, remove its benefits.";
    await editor.fill(draft);
    await see(editor).toHaveAccessibleDescription(/one expiry rule/i,{timeout:900});
    await button(page,"What can I enter?").press("Enter");
    const guide=page.getByRole("dialog");
    await see(guide).toContainText("Which benefits");
    await see(guide).toContainText("full document");
    await see(guide).toContainText("purchases");
    await layout(page,"guide");
    await scan(page,"guide");
    await page.keyboard.press("Escape");
    await see(button(page,"What can I enter?")).toBeFocused();
    await see(editor).toHaveValue(draft);
    await button(page,"Review rule").click();
    await see(page.getByRole("textbox",{name:"Silver grants"})).toBeVisible();
  } finally { await page.close(); }
});

test("keyboard playback moves and retains focus on the selected event and after a repair",async()=>{
  const page = await browser.newPage();
  try {
    await start(page);
    await button(page,"Review rule").press("Enter");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await button(page,"Confirm and replay").press("Enter");
    const events=page.locator(".events button");
    await events.first().focus();
    const selected=page.locator(".events [aria-current=step]");
    for (const [key,index] of [["ArrowRight",1],["End",3],["ArrowLeft",2],["Home",0],["ArrowDown",1],["ArrowUp",0]] as const) {
      await page.keyboard.press(key);
      await see(events.nth(index)).toHaveAttribute("aria-current","step");
      await see(selected).toBeFocused();
    }
    await button(page,"Next step").focus();
    for (let i=0;i<3;i++) await page.keyboard.press("Enter");
    await see(button(page,"Repair rule")).toBeFocused();
    await page.keyboard.press("Enter");
    await see(button(page,"Undo repair")).toBeFocused();
    await evidence(page,"View proof",/preservesSharedBenefit/);
    await button(page,"Undo repair").press("Enter");
    await see(button(page,"Repair rule")).toBeFocused();
  } finally { await page.close(); }
});

test("automated accessibility checks cover the editor, dialogs, all local examples and decision states",async()=>{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const click=(name:string)=>button(page,name).click();
  const errors=trackErrors(page);
  try {
    await start(page);
    await scan(page,"entry");
    await click("Feedback");
    await scan(page,"feedback");
    await page.keyboard.press("Escape");
    await click("Review rule");
    await see(button(page,"Confirm and replay")).toBeEnabled();
    await scan(page,"confirmation");
    await click("Confirm and replay");
    await see(page.locator(".diagram")).toBeVisible();
    await scan(page,"initial replay");
    for(let i=0;i<3;i++) await click("Next step");
    await scan(page,"conflict");
    await click("Repair rule");
    await see(page.locator("[data-verdict]")).toHaveText("Verified");
    await scan(page,"verified repair");
    await click("View proof");
    await scan(page,"proof dialog");
    await page.keyboard.press("Escape");
    await page.setViewportSize({width:390,height:844});
    await scan(page,"mobile replay");
    await click("Examples");
    await scan(page,"gallery");
    for (const title of ["Graduation plan","Internship eligibility","Shared payment","Student placements","Plan renewal","Refund window"]) {
      await page.getByRole("button",{name:new RegExp(title)}).click();
      await see(page.locator("[data-verdict]")).toHaveText("Conflict");
      await scan(page,title);
      await layout(page,title);
      await click("Examples");
    }
    expect(errors).toEqual([]);
  } finally { await page.close(); }
});

// Sample the actual drawn endpoints in viewport coordinates. Merely checking
// the ids can miss a stale path when a label wraps or the layout stacks.
async function observeMotion(page:Page, step:number, reduced:boolean, targets:number[]) {
  const observations = await page.evaluate(async ({step,targets,reduced})=>{
    const issues = new Set<string>();
    const phases = new Map(targets.map(i=>[i,new Set<string>()]));
    const sample = () => {
      const events = [...document.querySelectorAll<HTMLButtonElement>(".events button")];
      const active = events.findIndex(el=>el.getAttribute("aria-current")==="step");
      if (active !== step) issues.add("wrong event " + active);
      const source = events[step].getBoundingClientRect();
      const grants = [...document.querySelectorAll<HTMLElement>("[data-grant]")];
      const lines = [...document.querySelectorAll<SVGPathElement>(".connectors [data-from]")];
      const highlighted = grants.flatMap((g,i)=>g.hasAttribute("data-highlight") ? [i] : []);
      if (String(highlighted)!==String(targets) || String(lines.map(p=>Number(p.dataset.to)))!==String(targets)) issues.add("wrong targets");
      for (const line of lines) {
        // A nonzero transition on "all" can interpolate the SVG path itself
        // between events, even with an extremely short reduced-motion setting.
        const css = getComputedStyle(line);
        if (/\b(all|d)\b/.test(css.transitionProperty) && parseFloat(css.transitionDuration)>0)
          issues.add("connector geometry can transition");
        const row = grants[Number(line.dataset.to)];
        const destination = row.getBoundingClientRect();
        const start = line.getPointAtLength(0).matrixTransform(line.getScreenCTM()!);
        const end = line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM()!);
        const stacked = matchMedia("(max-width:740px)").matches;
        if (Number(line.dataset.from)!==step || Math.abs(start.x - (stacked ? source.left : source.right))>1 ||
          Math.abs(start.y - (source.top+source.bottom)/2)>1)
          issues.add("detached event "+JSON.stringify({step,from:line.dataset.from,x:start.x,y:start.y,
            expected:[stacked?source.left:source.right,(source.top+source.bottom)/2]}));
        if (Math.abs(end.x - destination.left)>1 || Math.abs(end.y - (destination.top+destination.bottom)/2)>1 ||
          line.parentElement?.dataset.state !== row.dataset.state) issues.add("detached grant");
        const tracer = line.nextElementSibling!;
        if (tracer.getAttribute("d")!==line.getAttribute("d")) issues.add("stale animation");
        const style = getComputedStyle(tracer);
        if (style.display!=="none") phases.get(Number(line.dataset.to))?.add(style.strokeDashoffset);
      }
    };
    // Inspect what was actually displayed before touching the animation clock.
    sample();
    const traces=[...document.querySelectorAll<SVGPathElement>(".connectors .tracer")];
    const animations=traces.flatMap(el=>el.getAnimations());
    if (!reduced) {
      if (traces.length!==targets.length || traces.some(el=>el.getAnimations().length!==1))
        issues.add("missing connector motion");
      for (const a of animations) {
        if (!["running","finished"].includes(a.playState) || a.playbackRate<=0)
          issues.add("connector did not start automatically");
        // Replay the same CSS animation from the beginning for late observers.
        a.currentTime=0;
      }
    } else if (animations.length) issues.add("animation during reduced motion");
    const resetPhases=()=>phases.forEach(values=>values.clear());
    const counts=()=>[...phases.values()].map(values=>values.size);
    resetPhases();
    sample();
    const t0 = performance.now();
    let frames=0;
    do {
      await new Promise(requestAnimationFrame);
      sample();
      frames++;
    } while (frames<8 || performance.now()-t0<160);
    const live=counts();
    resetPhases();
    if (!reduced) {
      // Sample every path again at known positions, including the end.
      for(const ratio of [0,0.25,0.5,0.75,1]) {
        for (const a of animations) {
          a.pause();
          a.currentTime=Number(a.effect!.getComputedTiming().endTime)*ratio;
        }
        await new Promise(requestAnimationFrame);
        sample();
        frames++;
      }
      for(const a of animations) a.finish();
    }
    return {issues:[...issues],live,positions:counts(),frames};
  }, {step,targets,reduced});
  expect(observations.issues).toEqual([]);
  for (const phases of observations.live) {
    if (reduced) expect(phases).toBe(0);
    else expect(phases).toBeGreaterThan(1);
  }
  expect(observations.positions).toEqual(targets.map(()=>reduced?0:5));
  return observations.frames;
}

test.each([[1366,768,false],[390,844,false],[1280,720,true],[390,844,true]] as const)(
  "connectors remain anchored at %d x %d through intermediate frames and reverse playback, reduced motion %s",
  async(width,height,reduced)=>{
    const page = await browser.newPage({viewport:{width,height},reducedMotion:reduced?"reduce":"no-preference"});
    const click=(name:string)=>button(page,name).click();
    try {
      await start(page);
      await click("Review rule");
      await click("Confirm and replay");
      let sampled=0;
      for (const step of [0,1,2,3,2,1,0,1,2,3]) {
        await page.locator(".events button").nth(step).click();
        // The first step is already selected. A late observer can arrive
        // after its animation has ended, even when every frame was correct.
        if (!sampled && !reduced) await page.locator(".tracer").first().evaluate(async el=>{
          await Promise.all(el.getAnimations().map(animation=>animation.finished));
        });
        sampled+=await observeMotion(page,step,reduced,step===0?[0]:step===3?[0,1,2]:[1,2]);
      }
      await click("Repair rule");
      await see(page.locator("[data-verdict]")).toHaveText("Verified");
      sampled+=await observeMotion(page,3,reduced,[1,2]);
      console.log("Sampled frames",sampled,"at",width,"reduced",reduced);
    } finally {await page.close();}
  });

test("arrow navigation stays connected when crossing the stacked layout boundary",async()=>{
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:"reduce"});
  try {
    await start(page);
    await button(page,"Review rule").click();
    await button(page,"Confirm and replay").click();
    await page.locator(".events button").first().focus();
    for(const width of [390,740,741,1280,390]) {
      await page.setViewportSize({width,height:800});
      await page.keyboard.press("ArrowRight");
      await observeMotion(page,1,true,[1,2]);
      await page.keyboard.press("ArrowLeft");
      await observeMotion(page,0,true,[0]);
    }
  } finally {await page.close();}
});

test.each([390,1280])("selected controls keep a readable surface under the pointer at %d",async width=>{
  const page=await browser.newPage({viewport:{width,height:844}});
  try {
    await page.route("**/api/whop/**",route=>route.fulfill({json:{ok:false,source:"public",reason:"offline"}}));
    await start(page);
    await button(page,"Review rule").click();
    const inspect=async(selector:string,label:string)=>{
      const selected=page.locator(selector);
      const colors=()=>selected.evaluate(el=>{
        const {color,backgroundColor}=getComputedStyle(el);
        return [color,backgroundColor];
      });
      await page.mouse.move(1,1);
      const resting=await colors();
      await selected.hover();
      expect.soft(await colors(),label).toEqual(resting);
      await scan(page,label);
    };
    await button(page,"Browse Whop").click();
    await inspect(".sources [aria-pressed=true]","Selected catalog source");
    await page.keyboard.press("Escape");
    await button(page,"Confirm and replay").click();
    await page.locator(".events button").last().click();
    await inspect(".events [aria-current=step]","Selected expiry event");
  } finally { await page.close(); }
});

test.each([["dark",false],["light",true]] as const)(
  "forced colors retain the selected source, step and related grants in the %s palette, reduced motion %s",
  async(colorScheme,reduced)=>{
    const page=await browser.newPage({viewport:{width:1280,height:720},colorScheme,forcedColors:"active",
      reducedMotion:reduced?"reduce":"no-preference"});
    const errors=trackErrors(page);
    const click=(name:string)=>button(page,name).click();
    try{
      // Keep the catalog entirely local. Focus and the selected source may differ.
      await page.route("**/api/whop/**",route=>route.fulfill({json:{
        ok:false,source:route.request().url().includes("catalog")?"catalog":"public",reason:"offline"
      }}));
      await start(page);
      expect(await page.evaluate(()=>matchMedia("(forced-colors: active)").matches)).toBe(true);
      await click("Review rule");
      await click("Browse Whop");
      await click("My catalog");
      await button(page,"Public").focus();
      await see(button(page,"Public")).toBeFocused();
      await see(button(page,"My catalog")).toHaveAttribute("aria-pressed","true");
      const underlined=async (selector:string)=>page.locator(selector).evaluateAll(elements=>
        elements.map(el=>getComputedStyle(el).textDecorationLine.includes("underline")));
      expect.soft(await underlined(".sources button")).toEqual([false,true,false]);
      await page.keyboard.press("Escape");
      await click("Confirm and replay");
      const events=page.locator(".events button");
      const check=async(current:number,highlighted:boolean[])=>{
        await see(events.nth(current)).toHaveAttribute("aria-current","step");
        expect.soft(await underlined(".events button > span:last-child")).toEqual([0,1,2,3].map(i=>i===current));
        const granted=await page.locator("[data-grant]").evaluateAll(rows=>rows.map(el=>{
          const style=getComputedStyle(el);
          return style.outlineStyle!=="none" && parseFloat(style.outlineWidth)>=2 && parseFloat(style.outlineOffset)<0;
        }));
        expect.soft(granted).toEqual(highlighted);
        const targets=highlighted.flatMap((on,i)=>on?[i]:[]);
        await observeMotion(page,current,reduced,targets);
        const visible=await page.locator(".connectors [data-to]").evaluateAll(all=>{
          const swatch=document.createElement("span");
          swatch.style.color="CanvasText";
          document.body.append(swatch);
          const ink=getComputedStyle(swatch).color;
          swatch.remove();
          return all.every(path=>getComputedStyle(path).stroke===ink);
        });
        expect.soft(visible).toBe(true);
      };
      await check(0,[true,false,false]);
      await click("Next step");
      await check(1,[false,true,true]);
      await page.setViewportSize({width:390,height:844});
      await click("Next step");
      await check(2,[false,true,true]);
      await click("Next step");
      await check(3,[true,true,true]);
      await click("Repair rule");
      await see(page.locator("[data-verdict]")).toHaveText("Verified");
      await check(3,[false,true,true]);
      await events.last().press("ArrowLeft");
      await see(events.nth(2)).toBeFocused();
      await check(2,[false,true,true]);
      await layout(page,"high contrast replay");
      expect(errors).toEqual([]);
    } finally {await page.close()}
  });
