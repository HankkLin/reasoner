import { expect, test } from "vitest";
import { handle } from "../server/api.ts";

function local(domain: string, facts: object, rules: object) {
  return { domain, facts, rules, assumptions: ["local-illustration"], provenance: { source: "local" }, confirmed: true };
}

async function calculate(input: unknown) {
  const response = await handle(new Request("http://localhost/api/analyze", {
    method:"POST", body:JSON.stringify(input)
  }), { version:"test", releaseDir:"", privateDir:"" });
  expect(response.status).toBe(200);
  return response.json();
}

const eligibility = local("string", { degree:"2027-05" }, { first:"2027-12", last:"2028-05" });
const split = local("bilt", { totalCents:19800, people:3 }, { capCents:6000 });
const placement = local("peri", { students:7 }, { slots:5 });
const renewal = local("netlify", { priceCents:10000, discount:20 }, { preserve:false });
const refund = local("vert", { purchase:"2027-03-01", delivery:"2027-03-06" }, { days:14, basis:"purchase" });

test.each([
  [eligibility, {offsetMonths:-7}, {offsetMonths:0}],
  [split, {shareCents:6600, overCents:600}, {shareCents:6600, overCents:0}],
  [placement, {placed:5, waiting:2}, {placed:7, waiting:0}],
  [renewal, {promisedCents:8000, renewalCents:10000}, {promisedCents:8000, renewalCents:8000}],
  [refund, {example:"2027-03-16", promisedThrough:"2027-03-20", proposedThrough:"2027-03-15"}, {example:null, proposedThrough:"2027-03-20"}]
] as const)("a calculated conflict and a reversible valid repair for $domain", async (input, before, after) => {
  const original = await calculate(input);
  expect(original).toMatchObject({ verdict:"Conflict", witness:before });
  expect(original.supportingRules.length).toBeGreaterThan(0);
  expect(original.evidence).toContain("Local");
  expect(original.repair.input.domain).toBe(input.domain);
  expect(await calculate(original.repair.input)).toMatchObject({ verdict:"Possible", witness:after });
  expect(await calculate(input)).toEqual(original);
  expect(await calculate({...input, confirmed:false})).toMatchObject({verdict:"Unknown"});
  expect(await calculate({...input, facts:{}})).toMatchObject({verdict:"Unknown"});
  expect(await calculate({...input, provenance:{source:"live"}})).toMatchObject({verdict:"Unknown"});
});

test("eligibility uses an inclusive month range and handles either side and inverted windows", async () => {
  const check = (degree: string) => calculate({...eligibility,facts:{degree}});
  expect(await check("2028-05")).toMatchObject({verdict:"Possible",witness:{offsetMonths:0}});
  expect(await check("2029-01")).toMatchObject({verdict:"Conflict",witness:{offsetMonths:8},repair:{input:{facts:{degree:"2028-05"}}}});
  expect(await check("2027-13")).toMatchObject({verdict:"Unknown"});
  expect(await calculate({...eligibility, rules:{first:"2029-01",last:"2028-12"}})).toMatchObject({verdict:"Unknown"});
});

test("equal shares require whole cents, even at the cap and at a zero cap", async () => {
  const check = (totalCents:number, people:number, capCents:number) =>
    calculate(local("bilt",{totalCents,people},{capCents}));
  expect(await check(4076,4,1019)).toMatchObject({verdict:"Possible",witness:{shareCents:1019}});
  expect(await check(10,2,0)).toMatchObject({verdict:"Conflict",witness:{shareCents:5,overCents:5}});
  const thirds = await check(1000,3,500);
  expect(thirds).toMatchObject({verdict:"Conflict",witness:{shareCents:null,remainderCents:1}});
  expect((await calculate(thirds.repair.input)).verdict).toBe("Possible");
  for (const args of [[3.2,1,5],[-1,2,10],[200,0,500],[200,5,-6]]) {
    expect((await check(args[0], args[1], args[2])).verdict).toBe("Unknown");
  }
});

test("placements produce a distinct seat per student, including surplus and zero slots", async () => {
  for (const [students,slots] of [[4,12],[10,0],[1,1],[11,7],[100,89]]) {
    const result = await calculate(local("peri",{students},{slots}));
    const seats = Math.min(students, slots);
    expect(result.witness).toMatchObject({placed:seats,waiting:students-seats,empty:slots-seats});
    expect(result.witness.assignments).toEqual(Array.from({length:seats},(_,i)=>[i+1,i+1]));
  }
});

test("renewal rounds the final charge once and a zero discount introduces no discrepancy", async () => {
  for (const [priceCents,discount,expected] of [[4999,25,3749],[1,50,1],[1500,0,1500],[199,100,0]]) {
    const result = await calculate(local("netlify",{priceCents,discount},{preserve:false}));
    expect(result.witness.promisedCents).toEqual(expected);
    expect(result.verdict).toBe(priceCents === expected ? "Possible" : "Conflict");
  }
});

test("refund example is the first separating day on or after delivery across leap days and long delays", async () => {
  const check = (purchase:string,delivery:string,days:number) =>
    calculate(local("vert",{purchase,delivery},{days,basis:"purchase"}));
  expect(await check("2028-02-27","2028-02-28",1)).toMatchObject({verdict:"Conflict",witness:{example:"2028-02-29"}});
  expect((await check("2027-12-01","2028-01-10",3)).witness.example).toBe("2028-01-10");
  expect((await check("2027-12-31","2027-12-31",0)).verdict).toBe("Possible");
  expect((await check("2027-02-29","2027-03-01",7)).verdict).toBe("Unknown");
  expect((await check("2027-02-28","2027-02-20",10)).verdict).toBe("Unknown");
});
