import { open, readFile } from 'node:fs/promises';
import { MAX_BYTES, readTraceReport } from './report.mjs';

export async function buildViewer() {
  const relative = name => readFile(new URL(name,import.meta.url),'utf8');
  const [template, parser, viewer] = await Promise.all([
    relative('./viewer.template.html'), relative('./report.mjs'), relative('./viewer.js'),
  ]);
  const marker = '<!-- INLINE_TRACE_VIEWER -->';
  if(template.split(marker).length!==2 || /<\/script\b/i.test(parser+viewer)) throw new Error('Invalid viewer template');
  const script=parser.replace(/^export /gm,'')+'\n'+viewer;
  return template.replace(marker,()=>'<script>\n'+script+'\n</script>');
}

async function parseFile(path){
  const file=await open(path,'r');
  try{
    const stat=await file.stat();
    if(!stat.isFile() || stat.size>MAX_BYTES)throw new Error('Trace must be a regular file of at most 1 MB');
    const buf=Buffer.alloc(MAX_BYTES+1);
    let offset=0;
    while(offset<buf.length){
      const {bytesRead}=await file.read(buf,offset,buf.length-offset,null);
      if(!bytesRead)break;
      offset+=bytesRead;
    }
    if(offset>MAX_BYTES)throw new Error('Trace is too large');
    return readTraceReport(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,offset)));
  }finally{await file.close();}
}

try{
  const args=process.argv.slice(2);
  if(args.length===1 && args[0]==='build')process.stdout.write(await buildViewer());
  else if(args.length===2 && args[0]==='read')process.stdout.write(JSON.stringify(await parseFile(args[1]),null,2)+'\n');
  else throw new Error('Usage: node tools/decision-trace-viewer/tool.mjs build | read <report.json>');
}catch(error){
  console.error(error instanceof Error ? error.message : 'Trace viewer failed');
  process.exitCode=1;
}
