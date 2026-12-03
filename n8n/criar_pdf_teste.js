// Cria um PDF FICTÍCIO que imita um plano de corte, para testar o caso "PRECISA CADASTRAR".
// MOBL0001 já existe na planilha; MOBL9998 é inventado.
// O PDF é impresso pelo Edge (sem abrir janela), que embute a fonte: o leitor de PDF
// do n8n não lê texto de PDF montado à mão com fonte padrão.
// Uso: node n8n/criar_pdf_teste.js  → entrada/TESTE - Plano de corte (MOBL9998).pdf
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const linhas = [
  'PLANO DE CORTE - TESTE (ARQUIVO FICTICIO)',
  'BOBINA BB-4600',
  'MOBL0001 345 BLANK GMW3032M-ST-S-CR420LA (ESP.1,20±0,06X345,0±0,3X565,0±0,3) 3 99%',
  'MOBL9998 410 BLANK GMW3032M-ST-S-CR420LA (ESP.1,50±0,08X410,0±0,3X600,0±0,3) 2 98%',
];
const html = path.join(os.tmpdir(), 'plano_teste.html');
fs.writeFileSync(html, `<html><meta charset="utf-8"><body style="font-family:Arial;font-size:11pt">${
  linhas.map(l => `<p>${l}</p>`).join('')}</body></html>`);

const destino = path.join(__dirname, '..', 'entrada', 'TESTE - Plano de corte (MOBL9998).pdf');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
execFileSync(edge, ['--headless', '--disable-gpu', '--no-pdf-header-footer',
  `--print-to-pdf=${destino}`, `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' });
console.log('Criado:', destino);
