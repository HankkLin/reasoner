import {expect,test} from "vitest";
import {expect as see} from "@playwright/test";
import {openBrowser,testPreview} from "./support.ts";
import {policyPdf} from "./pdf-cases.ts";
import {trackErrors} from "./journey.ts";

test("move a rejected PDF from the plan dialog into general review locally without picking the file twice",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    const errors=trackErrors(p),sent:string[]=[];
    p.on("request",r=>{if(r.method()!=="GET")sent.push(r.url())});
    p.setDefaultTimeout(3500);
    await p.goto(pair.url);
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    await click("Use a document");
    await p.getByLabel("Policy file",{exact:true}).setInputFiles({name:"company.pdf",mimeType:"application/pdf",
      buffer:policyPdf([[{text:"Consent required.",x:40,y:700},{text:"Unless exempt.",x:380,y:700}],["Appeals allowed."]])});
    await see(p.getByRole("alert")).toContainText("layout");
    await click("Review this PDF in document analysis");
    await see(p.getByRole("dialog")).toHaveCount(0);
    await p.getByText("Preview text",{exact:true}).click();
    await see(p.getByLabel("Document text")).toHaveValue(/Consent required\.[\s\S]*Unless exempt\./);
    await see(p.getByRole("button",{name:"Analyze",exact:true})).toBeEnabled();
    await click("Next page");
    await see(p.getByLabel("Document text")).toHaveValue("Appeals allowed.");
    await click("Remove");
    await click("Examples");await click("Back");
    await click("Use a document");
    await p.getByLabel("Policy text",{exact:true}).fill("Every term starts on a Friday.");
    await click("Review this text in document analysis");
    await see(p.getByLabel("Document text")).toHaveValue("Every term starts on a Friday.");
    expect(sent).toEqual([]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);

test("uncertain reading order or a scan leaves other pages intact, with review and correction on device",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    const errors=trackErrors(p),sent:string[]=[];
    p.on("request",r=>{if(r.method()!=="GET")sent.push(r.url())});
    p.setDefaultTimeout(4000);
    await p.goto(pair.url+"/#analyze");
    const input=p.getByLabel("Open policy file");
    const file=(buffer:Buffer)=>input.setInputFiles({name:"private-company.pdf",mimeType:"application/pdf",buffer});
    const button=(name:string)=>p.getByRole("button",{name,exact:true});
    const editor=p.getByRole("textbox",{name:"Document text",exact:true});
    await file(policyPdf([["Registration persists."],[
      {text:"The records are confidential.",x:40,y:700},{text:"Unless consent is given.",x:380,y:700}
    ],[],["A separate exception."]]));
    await p.getByText("Preview text",{exact:true}).click();
    await see(p.getByText("4 pages",{exact:true})).toBeVisible();
    const pagePicker=p.getByLabel("Go to page");
    await pagePicker.selectOption("2");
    await see(editor).toHaveValue(/The records are confidential\.[\s\S]+Unless consent is given\./);
    await see(p.getByText(/may affect reading order/).last()).toBeVisible();
    await editor.fill("The records are confidential unless consent is given.");
    await pagePicker.selectOption("3");
    await see(editor).toHaveValue("");
    await see(p.getByText(/no readable text/i).last()).toBeVisible();
    await see(button("Analyze")).toBeEnabled();
    await p.getByText("Advanced · enter rules manually").click();
    await see(button("Review locally")).toBeDisabled();
    await editor.fill("Consent applies only to the requested records.");
    await pagePicker.selectOption("4");
    await see(editor).toHaveValue("A separate exception.");
    await pagePicker.selectOption("1");
    await see(editor).toHaveValue("Registration persists.");
    await see(p.getByLabel(/checked.*reading order/i)).toHaveCount(0);
    await see(button("Review locally")).toBeEnabled();
    expect(sent).toEqual([]);
    expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await file(Buffer.from("corrupt"));
    await see(p.getByRole("alert")).toContainText("PDF");
    await see(editor).toHaveValue("Registration persists.");
    await file(policyPdf(Array.from({length:50},(_,i)=>["Paragraph "+i+"."])));
    await see(p.getByText("50 pages",{exact:true})).toBeVisible();
    await pagePicker.selectOption("50");
    await see(editor).toHaveValue("Paragraph 49.");
    await see(button("Analyze")).toBeEnabled();
    expect(sent).toEqual([]);
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);

test("upload an unfamiliar text file, review the relationships, then ask and check without a model",async()=>{
  const pair=await testPreview(),browser=await openBrowser();
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720}});
    p.setDefaultTimeout(4500);
    const errors=trackErrors(p),sent:string[]=[];
    p.on("request",r=>{if(r.method()!=="GET")sent.push(r.postData()??"")});
    await p.goto(pair.url+"/#analyze");
    const input=p.getByLabel("Open policy file");
    const click=(name:string)=>p.getByRole("button",{name,exact:true}).click();
    const text="Has permit -> May exhibit\nMay exhibit -> Receives badge";
    await input.setInputFiles({name:"unseen-policy.txt",mimeType:"text/plain",buffer:Buffer.from(text)});
    await see(p.getByLabel("Document text")).toHaveValue(text);
    await p.getByLabel("Your question").fill("If I have a permit, will I receive a badge?");
    await p.getByText("Advanced · enter rules manually").click();
    await click("Review locally");
    await p.getByLabel("Claim to check").selectOption({label:"Receives badge"});
    await click("+ Add starting fact");
    await p.getByLabel("Starting fact 1",{exact:true}).selectOption({label:"Has permit"});
    await click("Review interpretation");
    expect(sent).toHaveLength(0);
    await click("Confirm and check");
    await see(p.locator("[data-logic-verdict]")).toHaveText("Yes");
    const chain=p.locator("[data-reasoning-chain]");
    await see(chain).toContainText(/permit.*exhibit.*badge/is);
    await see(chain.locator("[data-step-citation]")).toHaveCount(2);
    await click("Edit rules");
    await see(p.locator("[data-logic-verdict]")).toHaveCount(0);
    await p.getByRole("button",{name:"Delete rule 2"}).click();
    await click("Review interpretation");
    await click("Confirm and check");
    await see(p.locator("[data-logic-verdict]")).toHaveText("Not determined");
    await click("Back to document");
    await see(p.getByLabel("Document text")).toHaveValue(text);
    expect(sent).toHaveLength(2);
    expect(sent.join("")).not.toContain("unseen-policy");
    expect(errors).toEqual([]);
  }finally{await browser.close();await pair.stop()}
},90000);
