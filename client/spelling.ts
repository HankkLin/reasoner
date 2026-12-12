// A spelling cue must never change a grant. Compare only labels without
// an exact counterpart on the other purchase. The reviewer decides.
function key(name:string) {
  return name.normalize("NFKC").toLowerCase().replaceAll("’","'").replace(/[\p{Zs}\p{Pd}_]/gu,"");
}

function difference(x:string[],y:string[]) {
  let start=0, endX=x.length,endY=y.length;
  while(start<endX && start<endY && x[start]===y[start])start++;
  while(endX>start && endY>start && x[endX-1]===y[endY-1]){endX--;endY--}
  return {start,endX,endY};
}

// Highlight original graphemes, never slices of a normalized key. A single
// visible character can contain combining marks or several emoji.
const graphemes=typeof Intl.Segmenter==="function" ? new Intl.Segmenter() : undefined;
const letters=(s:string)=>graphemes ? Array.from(graphemes.segment(s),part=>part.segment) : [s];

export function spellingDifference([left,right]:[string,string]) {
  const a=letters(left),b=letters(right);
  const {start,endX,endY}=difference(a,b);
  return {prefix:a.slice(0,start).join(""),suffix:a.slice(endX).join(""),
    first:a.slice(start,endX).join(""),second:b.slice(start,endY).join("")};
}

function similar(left:string,right:string) {
  const a=key(left),b=key(right);
  if (a===b) return !!a;
  // Do not propose corrections for numbered tiers, short codes or
  // deliberately distinct section letters such as Course A and Course B.
  if (/[\p{N}]/u.test(a+b) || /[\s_-]\p{L}$/u.test(left) || /[\s_-]\p{L}$/u.test(right)) return false;
  const x=Array.from(a),y=Array.from(b);
  if(Math.min(x.length,y.length)<4 || Math.abs(x.length-y.length)>1) return false;
  const {start,endX,endY}=difference(x,y);
  const width=Math.max(endX,endY)-start;
  if(width<=1) return true;
  // A letter entered one or two places too early or late.
  if(width>3 || endX!==endY)return false;
  const moved=(s:string[],t:string[])=>s[start]===t[endY-1] &&
    s.slice(start+1,endX).join("")===t.slice(start,endY-1).join("");
  return moved(x,y)||moved(y,x);
}

export function spellingPairs(expiring:string[],others:string[][]) {
  const pairs:[string,string][]=[];
  for(const plan of new Set(expiring)){
    const compared=new Set<string>();
    for(const list of others) {
      if(list.includes(plan)) continue;
      for(const name of list) {
        if(compared.has(name) || expiring.includes(name)) continue;
        compared.add(name);
        if(similar(plan,name))pairs.push([plan,name]);
      }
    }
  }
  return pairs;
}
