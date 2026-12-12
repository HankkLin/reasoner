// Qualifiers that can look like ordinary entries in a comma-separated
// purchase list. These are review cues, not a claim to understand prose.
const date = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekday|weekend)s?" +
  "|january|february|march|april|may|june|july|august|september|october|november|december" +
  "|today|tomorrow|midnight|noon|20\\d\\d";
const amount = "(?:\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const period = "(?:(?:business|calendar) )?(?:minute|hour|day|week|month|year)";
const cycle = "(?:(?:academic )?(?:term|semester|quarter)|(?:(?:paid|billing|trial|subscription) )?(?:cycle|period))";
const accessEvent = "(?:expiry|expiration|renewal|activation|cancellation|refund)";
const qualifiers = [
  "unless","except(?:ing)?","exceptions?","exclud(?:e[ds]?|ing)","barring","in (?:the event|case) of",
  "only (?:if|when|on)","provided","subject to",
  "otherwise","even if","if","notwithstanding","however","conditional (?:on|upon)","depend(?:s|ing|ent)? (?:on|upon)",
  "requires?","requiring","because","due to","contingent (?:on|upon)","(?:limited|restricted|available) to",
  "as (?:long|soon) as","on condition (?:of|that)","regardless of","exclusive to","during","pending",
  "once","upon","while","until","before","after","as of",
  "on (?:(?:successful|full|confirmed|completed) )?(?:payment|receipt|approval|renewal|activation|refund|cancellation)",
  // Match the whole cue at the start of a possible continuation, such
  // as "Disabled on expiry". Leave titles like "Through the Lens" alone.
  "(?:(?:disabled|removed|lost|valid) )?(?:at|on|beyond) "+accessEvent,
  "(?:valid )?through (?:the )?(?:(?:end|start) of (?:the )?)?"+cycle,
  "(?:starting|effective|available|valid) (?:(?:on|in|to|through|from) )?(?:"+date+"|immediately|next "+period+")",
  "on (?:the )?(?:first|second|third|last|final) (?:"+period+"|"+date+")",
  "renew(?:s|ed|able) (?:daily|weekly|monthly|quarterly|annually|yearly|every "+period+")",
  // "30-day Workshop" can be a title. "For 30 days" limits a grant.
  "(?:up to|within|for) "+amount+" "+period+"s?", "\\d+ "+period+"s",
  "per "+cycle,"per (?:person|user|member|purchase|day|week|month|year|account|team)","at (?:most|least)",
  "(?:over|under) \\d+","(?:on|through|in|at|on or after) (?:"+date+")"
];

export const possibleCondition = new RegExp("\\b(?:"+qualifiers.join("|").replaceAll(" ","[\\s-]+")+")\\b","iu");

// Retain a section label as part of a quoted exception. A decimal
// point in “Section 2.3 Exceptions” does not end the sentence.
const section=/^[\t \p{Zs}*#_>+~•-]*(?:(?:section|clause)\s+)?(?:\d+(?:\.\d+)*(?:[.)]\s*|\s+)|[a-z][.)]\s*)[*_]*/iu;

export function conditionHeadingLength(text:string) {
  const prefix=section.exec(text)?.[0];
  if(!prefix) return 0;
  const body=text.slice(prefix.length).normalize("NFKC");
  return /^but\b/i.test(body) || possibleCondition.exec(body)?.index===0 ? prefix.length : 0;
}
