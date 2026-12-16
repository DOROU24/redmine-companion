import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const files = [
  ['jquery','https://ajax.googleapis.com/ajax/libs/jquery/1.9.1/jquery.min.js','c12f6098e641aaca96c60215800f18f5671039aecf812217fab3c0d152f6adb4'],
  ['select2','https://cdnjs.cloudflare.com/ajax/libs/select2/4.0.0/js/select2.min.js','58ee90710484339bf01cbe1e00d51dfe6cf146a472c4fdd15a3fabe854b9a979'],
];
for (const [name,url,sha] of files) {
  const dst=fileURLToPath(new URL('../dist/'+name+'-fixture.js',import.meta.url));
  if (!existsSync(dst)) execFileSync(process.platform==='win32'?'curl.exe':'curl',['--fail','--silent','--show-error','--location','--max-time','20',url,'--output',dst],{stdio:'inherit'});
  if(createHash('sha256').update(readFileSync(dst)).digest('hex')!==sha) throw Error('Fixture dependency checksum mismatch: '+name);
}
