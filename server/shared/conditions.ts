// Qualifiers that can look like ordinary entries in a comma-separated
// purchase list. These are review cues, not a claim to understand prose.
const date = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekday|weekend)s?" +
  "|january|february|march|april|may|june|july|august|september|october|november|december" +
  "|today|tomorrow|midnight|noon|20\\d\\d";
const qualifiers = [
  "unless","except","exceptions?","excluding","only (?:if|when|on)","provided (?:that|however)","subject to",
  "otherwise","even if","if","notwithstanding","however","conditional (?:on|upon)","depending (?:on|upon)",
  "as (?:long|soon) as","on condition (?:of|that)","regardless of","exclusive to","during","pending",
  "upon request","per (?:person|user|member|purchase|day|week|month|year|account|team)","at (?:most|least)",
  "(?:over|under) \\d+","(?:on|through|in|at|on or after) (?:"+date+")"
];

export const possibleCondition = new RegExp("\\b(?:"+qualifiers.join("|").replaceAll(" ","[\\s-]+")+")\\b","iu");
