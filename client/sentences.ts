import type { Illustration } from "../server/gallery.ts";
import type { DegreePlan } from "../server/graduation.ts";
import type { Interpretation } from "../server/language.ts";

export type Input = DegreePlan | Illustration;
type Fields = [string, string][];
const month = new Intl.DateTimeFormat("en-US", {month:"long", year:"numeric", timeZone:"UTC"});
function displayMonth(value: string) {
  return /^20\d\d-(0[1-9]|1[012])$/.test(value) ? month.format(new Date(value+"-01")) : value;
}
const usd = (n: number) => "$" + (n / 100).toFixed(2);
const count = (n: number, label: string) => n + " " + label + (n===1 ? "" : "s");
const season = (p: DegreePlan) => p.facts.terms[p.rules.target];

export const guidance: Record<Input["domain"], string> = {
  graduation:"Choose May or December from 2027 to 2029. You can include a limit of 1 to 8 courses. Your course list stays the same.",
  string:"Use full month names and years from 2000 to 2099. The first and last eligible months both count.",
  bilt:"Use US dollars with up to two decimals and 1 to 500 people. Each person pays the same amount.",
  peri:"Use 1 to 500 students and 0 to 500 slots. Each student needs one slot.",
  netlify:"Give the promised discount as a whole percentage. The renewal rule either charges the full price or keeps the discount.",
  vert:"Enter the proposed rule for 0 to 365 days. The promise always counts from delivery. Omit both dates to keep them."
};

// Start from this tab's actual figures. Opening the dialog never changes them.
export function wording(plan: Input) {
  const {facts:f, rules:r, domain} = plan;
  switch(domain) {
    case "graduation": {
      const {season:term,year} = season(plan);
      return "Can I graduate by " + (term==="Spring" ? "May " : "December ") + year +
        " with up to " + count(r.capacity,"course") + " per term?";
    }
    case "string": return "Graduate in " + displayMonth(f.degree) + ". The internship accepts graduates from " +
      displayMonth(r.first) + " through " + displayMonth(r.last) + ".";
    case "bilt": return "Split " + usd(f.totalCents) + " equally among " + f.people +
      (f.people===1 ? " person" : " people") + " with a " + usd(r.capCents) + " cap.";
    case "peri": return "Place " + count(f.students,"student") + " in " + count(r.slots,"slot") + ".";
    case "netlify": return "Keep " + (/^(8|11|18|8\d)$/.test(String(f.discount)) ? "an " : "a ") + f.discount + "% discount on a " + usd(f.priceCents) +
      " plan. The renewal rule " + (r.preserve ? "keeps the discount." : "charges the full price.");
    case "vert": return "Purchased " + f.purchase + ". Delivered " + f.delivery + ". Allow refunds within " +
      count(r.days,"day") + " of " + r.basis + ".";
  }
}

function fields(plan: Input): Fields {
  const {facts:f, rules:r, domain} = plan;
  switch(domain) {
    case "graduation": return [["Target term",season(plan).season + " " + season(plan).year],["Courses per term",String(r.capacity)]];
    case "string": return [["Degree",displayMonth(f.degree)],["First eligible",displayMonth(r.first)],["Last eligible",displayMonth(r.last)]];
    case "bilt": return [["Bill total",usd(f.totalCents)],["People",String(f.people)],["Cap per person",usd(r.capCents)]];
    case "peri": return [["Students",String(f.students)],["Available slots",String(r.slots)]];
    case "netlify": return [["List price",usd(f.priceCents)],["Discount",f.discount+"%"],["Renewal",r.preserve ? "Keep discount" : "Full price"]];
    case "vert": return [["Purchased",f.purchase],["Delivered",f.delivery],["Refund days",String(r.days)],
      ["Proposed start",r.basis==="purchase" ? "Purchase" : "Delivery"]];
  }
}

// Only called after checking the full parse against this domain and text.
// No outside month is silently converted to the nearest semester.
function materialize(plan: Input, v: Interpretation["values"]): Input | string {
  switch (plan.domain) {
    case "graduation": {
      const target=plan.facts.terms.findIndex(t=>t.year===v.year &&
        ((t.season==="Spring" && v.month===5) || (t.season==="Fall" && v.month===12)));
      if (target<0) return guidance.graduation;
      return {...plan,rules:{target,capacity:Number(v.capacity ?? plan.rules.capacity)}};
    }
    case "string": return {...plan,facts:{degree:String(v.degree)},rules:{first:String(v.first),last:String(v.last)}};
    case "bilt": return {...plan,facts:{totalCents:Math.round(Number(v.total)*100),people:Number(v.people)},
      rules:{capCents:Math.round(Number(v.cap)*100)}};
    case "peri": return {...plan,facts:{students:Number(v.students)},rules:{slots:Number(v.slots)}};
    case "netlify": return {...plan,facts:{priceCents:Math.round(Number(v.price)*100),discount:Number(v.discount)},
      rules:{preserve:v.preserve===true}};
    case "vert": return {...plan,
      facts:{purchase:String(v.purchase ?? plan.facts.purchase),delivery:String(v.delivery ?? plan.facts.delivery)},
      rules:{days:Number(v.days),basis:v.basis==="purchase" ? "purchase" : "delivery"}};
  }
}

export function reviewValues(plan: Input, parsed: Interpretation) {
  if (!parsed.supported) return parsed.issues[0];
  const next=materialize(plan,parsed.values);
  if (typeof next==="string") return next;
  const old=fields(plan);
  const rows=fields(next).map(([label,value],i)=>({label,value,before:old[i][1]}));
  return {next,rows,changed:rows.some(row=>row.before!==row.value)};
}
