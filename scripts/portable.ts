import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { checkBundle, viteOptions } from "./build.ts";
import { base, portableFile } from "./release.ts";
import { cleanRevision } from "./reproduce.ts";

const plain = (bytes:string|Uint8Array) => Buffer.from(bytes).toString("utf8").replaceAll("\r\n","\n");
const escapeText = (s:string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");

// Keep the PDF worker as its own execution context. A local file cannot
// import a second file by URL, so the browser starts it from embedded bytes.
export async function buildPortable(root:string, id:string) {
  const destination=portableFile(root,id);
  const options=viteOptions(id);
  const worker="pdfjs-dist/build/pdf.worker.min.mjs?worker";
  const built=await build({
    ...options,
    define:{...options.define,__PORTABLE__:"true"},
    resolve:{alias:[{find:worker,replacement:worker+"&inline"}]},
    build:{
      write:false, sourcemap:false, modulePreload:false, cssCodeSplit:false, license:{fileName:"third-party.md"},
      rolldownOptions:{ input:resolve("client/main.tsx"),output:{codeSplitting:false} }
    }
  });
  const outputs=(Array.isArray(built)?built:[built]).flatMap(result=>{
    if(!("output" in result))throw Error("Unexpected portable build mode");
    return result.output;
  });
  const entry=outputs.find(item=>item.type==="chunk");
  const assets=outputs.filter(item=>item.type==="asset");
  const styles=assets.find(item=>item.fileName.endsWith(".css"));
  const notices=assets.find(item=>item.fileName==="third-party.md");
  if(!entry || !styles || !notices || outputs.length!==3 || entry.imports.length || entry.dynamicImports.length)
    throw Error("Expected self-contained script, styles and notices. Found "+outputs.map(item=>item.fileName).join(", "));
  const script=plain(entry.code).replace(/<\/script/gi,part=>"<\\/"+part.slice(2));
  const css=plain(styles.source);
  if (/<\/style/i.test(css) || /\/api\/|node:child_process|node:fs\b|node:crypto\b/.test(script))
    throw Error("Review the standalone bundle for server code or unsafe markup");
  const digest=createHash("sha256").update(script).digest("base64");
  const policy="default-src 'none'; script-src 'sha256-"+digest+"'; worker-src blob:; style-src 'unsafe-inline'; "+
    "img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
  const html=[
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="'+policy+'">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="theme-color" content="#f7f5ef"><link rel="icon" href="data:,">',
    '<title>Asterisk · Offline copy</title><style>'+css+'</style></head><body>',
    '<div id="root">Opening Asterisk. Use a current desktop browser with JavaScript enabled.</div>',
    '<div hidden id="notices">'+escapeText(plain(notices.source))+'</div>',
    '<script type="module">'+script+'</script></body></html>'
  ].join("\n");
  const dir=dirname(destination);
  await mkdir(dir,{recursive:true});
  try {
    await writeFile(destination,html,{flag:"wx"});
  } catch(error) {
    if((error as NodeJS.ErrnoException).code!=="EEXIST") throw error;
    if(await readFile(destination,"utf8")!==html) throw Error("Different standalone file already exists for this build");
  }
  await checkBundle(dir);
  console.log("PASS standalone browser file",id,destination);
  return destination;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const testRoot=process.env.TEST_BUILD_ROOT;
  const id=testRoot && process.argv[2] ? process.argv[2] : cleanRevision();
  await buildPortable(testRoot || base,id);
}
