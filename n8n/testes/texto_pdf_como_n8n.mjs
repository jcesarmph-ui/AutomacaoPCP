// Lê um PDF exatamente como o bloco "Extract from File" (PDF) do n8n 2.x lê
// (mesma biblioteca pdfjs e mesma regra de juntar o texto). Uso:
//   node n8n/testes/texto_pdf_como_n8n.mjs arquivo.pdf [mais.pdf ...]  -> imprime JSON {arquivo: texto}
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const N8N = '<PASTA_DO_NODE>/node_modules/n8n/node_modules/n8n-nodes-base/';
const req = createRequire(N8N + 'package.json');
if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = (await import('file:///' + req.resolve('@thednp/dommatrix'))).default;
}
const { getDocument } = await import('file:///' + req.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
const parseText = (tc) => { let lastY; const t = [];
  for (const it of tc.items) if ('str' in it) { t.push(lastY == it.transform[5] || !lastY ? it.str : `\n${it.str}`); lastY = it.transform[5]; }
  return t.join(''); };
const saida = {};
for (const f of process.argv.slice(2)) {
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(f)), verbosity: 0 }).promise;
  const pags = [];
  for (let i = 1; i <= doc.numPages; i++) pags.push(parseText(await (await doc.getPage(i)).getTextContent()));
  saida[path.basename(f)] = pags.join('\n\n');
}
console.log(JSON.stringify(saida, null, 1));
