import { expect, test } from "vitest";
import { examples } from "../client/examples.ts";
import { parseRule } from "../server/language.ts";

const supported = [
  ["graduation","Can I graduate by May 2028 with up to three courses per term?",{month:5,year:2028,capacity:3}],
  ["graduation","Graduate by December 2029 with at most 1 course per term.",{month:12,year:2029,capacity:1}],
  ["graduation","Can I finish by May 2027?",{month:5,year:2027}],
  ["string",examples.string.rule,{degree:"2027-05",first:"2027-12",last:"2028-05"}],
  ["string","I will graduate in January 2000. The internship accepts graduates from February 2001 through December 2099.",{degree:"2000-01",first:"2001-02",last:"2099-12"}],
  ["bilt",examples.bilt.rule,{total:198,people:3,cap:60}],
  ["bilt","Can we split $999999.99 evenly among 500 people with a $0 cap?",{total:999999.99,people:500,cap:0}],
  ["bilt","Split $0.01 equally between two people with a $0.10 cap.",{total:0.01,people:2,cap:0.1}],
  ["peri",examples.peri.rule,{students:7,slots:5}],
  ["peri","Can I place 500 students in zero slots?",{students:500,slots:0}],
  ["netlify",examples.netlify.rule,{discount:20,price:100,preserve:false}],
  ["netlify","Keep a 100% discount on a $16.05 plan. The renewal rule keeps the discount.",{discount:100,price:16.05,preserve:true}],
  ["vert",examples.vert.rule,{days:14,basis:"purchase"}],
  ["vert","Purchased 2028-02-29. Delivered 2028-03-05. Refunds within 365 days of delivery.",{
    purchase:"2028-02-29",delivery:"2028-03-05",days:365,basis:"delivery"
  }]
] as const;

test.each(supported)("reads the complete %s input · %s",(domain,text,values)=>{
  const result=parseRule({domain,text});
  expect(result).toMatchObject({supported:true,text,issues:[],clauses:[{original:text,kind:"facts"}]});
  expect(result.values).toEqual(values);
});

test("the reader does not discard negation, additional rules or a second question",()=>{
  for(const [domain,text] of supported) for(const addition of [
    " Unless the request is pending.", " And charge a fee.", " Can I cancel?", " Except for graduates in June.", " Not always."
  ]) expect(parseRule({domain,text:text+addition})).toMatchObject({supported:false, values:{}});
});

const invalid = {
  graduation:["Can I graduate by May 2028 with up to zero courses per term?",
    "Graduate by December 2029 with at most 9 courses per term.","Can I not graduate by May 2027?",
    "I graduate in 2028","Finish by May 2027 or December 2027."],
  string:["Graduate in March 2027. The internship accepts graduates from July 2027 through June 2027.",
    "Graduate in December 2026. The internship accepts graduates from July 2027 until June 2028.",
    "Graduate in Maybe 2027. The internship accepts graduates from July 2027 through June 2028."],
  peri:["Assign 501 students to 1 slot.","Assign one student to 501 slots.","Place 0 students in 1 slot.",
    "Can I place 7 students in 5 slots, two students per slot?"],
  bilt:["Split $1.001 equally among 2 people with a $1 cap.", "Split $1 equally among 501 people with a $1 cap.",
    "Split $1000000 equally among 2 people with a $1 cap.", "Split $1 equally among 2 people with a -$1 cap."],
  netlify:["Keep a 101% discount on a $10 plan. The renewal rule keeps the discount.",
    "Keep a 30% discount on a $0 plan. The renewal rule keeps the discount.",
    "Keep a 30% discount on a $100 plan. The renewal rule sometimes keeps the discount.",
    "Keep a 30% discount on a $100 plan. The renewal rule keeps a 20% discount."],
  vert:["Purchased 2027-02-29. Delivered 2027-03-01. Refunds within 14 days of purchase.",
    "Purchased 2028-02-29. Delivered 2028-02-28. Refunds within 14 days of purchase.",
    "Purchased 2028-02-29. Refunds within 14 days of purchase.", "Allow refunds within 366 days of purchase.",
    "Allow refunds within 14 days of purchase. The proposed check counts from delivery."]
};
test.each(Object.entries(invalid))("blocks impossible or unsupported %s conditions",(domain,examples)=>{
  for(const text of examples) {
    const blocked=parseRule({domain,text});
    expect(blocked,text).toMatchObject({supported:false,clauses:[]});
    expect(blocked.values).toEqual({});
  }
});
