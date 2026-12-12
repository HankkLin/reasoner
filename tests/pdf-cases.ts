// Small text documents with explicit baselines and spacing. Fixtures are
// generated for this test only. No imported policies or account material.
type Line = string | {text:string;x:number;y:number};
export function policyPdf(pages:Line[][]) {
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(4+i*2)+" 0 R").join(" ")+"] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
  ];
  pages.forEach((lines,i)=>{
    const stream=lines.map((line,index)=>{
      const {text,x,y}=typeof line==="string" ? {text:line,x:45,y:740-index*34} : line;
      return "BT /F 12 Tf "+x+" "+y+" Td ("+text.replace(/[()\\]/g,"\\$&")+") Tj ET\n";
    }).join("");
    objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 3 0 R >> >> /Contents "+
      (5+i*2)+" 0 R >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");
  });
  let result="%PDF-1.7\n";
  const offsets:string[]=[];
  for(const [i,body] of objects.entries()){
    offsets.push(String(result.length).padStart(10,"0")+" 00000 n \n");
    result+=(i+1)+" 0 obj\n"+body+"\nendobj\n";
  }
  const xref=result.length;
  result+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n"+offsets.join("")+
    "trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
  return Buffer.from(result,"latin1");
}
