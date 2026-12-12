// Qualifiers that can look like ordinary entries in a comma-separated
// purchase list. These are review cues, not a claim to understand prose.
const date = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekday|weekend)s?" +
  "|january|february|march|april|may|june|july|august|september|october|november|december" +
  "|today|tomorrow|midnight|noon|20\\d\\d";
const amount = "(?:\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const period = "(?:(?:business|calendar) )?(?:minute|hour|day|week|month|year)";
const qualifiers = [
  "unless","except","exceptions?","excluding","only (?:if|when|on)","provided","subject to",
  "otherwise","even if","if","notwithstanding","however","conditional (?:on|upon)","depend(?:s|ing|ent)? (?:on|upon)",
  "requires?","requiring","because","due to","contingent (?:on|upon)","(?:limited|restricted|available) to",
  "as (?:long|soon) as","on condition (?:of|that)","regardless of","exclusive to","during","pending",
  "once","upon","while","until","before","after","as of",
  "on (?:(?:successful|full|confirmed|completed) )?(?:payment|receipt|approval|renewal|activation|refund|cancellation)",
  // "30-day Workshop" can be a title. "For 30 days" limits a grant.
  "(?:up to|within|for) "+amount+" "+period+"s?", "\\d+ "+period+"s",
  "per (?:person|user|member|purchase|day|week|month|year|account|team)","at (?:most|least)",
  "(?:over|under) \\d+","(?:on|through|in|at|on or after) (?:"+date+")"
];

export const possibleCondition = new RegExp("\\b(?:"+qualifiers.join("|").replaceAll(" ","[\\s-]+")+")\\b","iu");
