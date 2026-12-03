// Gera n8n/leitor_planos_itaesbra.json (o fluxo para importar no n8n) a partir do
// código do bloco "Conferir códigos", que fica num arquivo .js separado para ser lido melhor.
// Uso: node n8n/montar_fluxo_leitor.js
const fs = require('fs');
const path = require('path');

const PASTA = '//mgserver/MG CENTRO DE SERVIÇOS/PCP/teste leitor de planos';
const PLANILHA = '//mgserver/MG CENTRO DE SERVIÇOS/ENGENHARIA/Códigos - Clientes e MG/030 - ITAESBRA/Lista de Numeração Bobina Mãe e Filha - ITAESBRA.xls';
const codigo = fs.readFileSync(path.join(__dirname, 'conferir_codigos_pasta.js'), 'utf8');

let n = 0;
const no = (name, type, typeVersion, parameters, extra = {}) => ({
  parameters, id: `b2000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  name, type, typeVersion, position: [n * 220, 0], ...extra,
});
const se = (leftValue, operator, rightValue = '') => ({
  conditions: {
    options: { caseSensitive: false, leftValue: '', typeValidation: 'loose', version: 2 },
    conditions: [{ id: `c${n}`, leftValue, rightValue, operator }],
    combinator: 'and',
  },
  // Ignore Case: '.PDF' maiúsculo também vale
  options: { ignoreCase: true },
});

const nos = [
  no('Chegou plano na pasta', 'n8n-nodes-base.localFileTrigger', 1, {
    triggerOn: 'folder',
    path: `${PASTA}/1 - Novos`,
    events: ['add'],
    options: { awaitWriteFinish: true, usePolling: true, depth: 0 },
  }, { notes: 'Dispara quando um arquivo novo cai em "1 - Novos". Use Polling: sem ele o Windows dá erro EBUSY.' }),
  no('É PDF?', 'n8n-nodes-base.if', 2.2,
    se('={{ $json.path }}', { type: 'string', operation: 'endsWith' }, '.pdf')),
  no('Abrir planilha Itaesbra (só leitura)', 'n8n-nodes-base.readWriteFile', 1,
    { operation: 'read', fileSelector: PLANILHA, options: {} },
    { notes: 'Só lê a planilha original da rede: nada é gravado nela.' }),
  no('Ler Bobina Filha', 'n8n-nodes-base.extractFromFile', 1,
    { operation: 'xls', options: { sheetName: 'Lista de Numeração-Bobina Filha' } }),
  no('Abrir o plano', 'n8n-nodes-base.readWriteFile', 1, {
    operation: 'read',
    fileSelector: "={{ $('Chegou plano na pasta').first().json.path.replace(/\\\\/g, '/') }}",
    options: {},
  }, { executeOnce: true }),
  no('Ler texto do PDF', 'n8n-nodes-base.extractFromFile', 1, { operation: 'pdf', options: {} }),
  no('Conferir códigos', 'n8n-nodes-base.code', 2, { jsCode: codigo }),
  no('Mover o plano', 'n8n-nodes-base.executeCommand', 1, {
    command: "=powershell -NoProfile -Command \"Move-Item -LiteralPath '{{ $json.origem_win }}' -Destination '{{ $json.destino_win }}' -Force\"",
  }),
  no('Precisa cadastrar?', 'n8n-nodes-base.if', 2.2,
    se('={{ $json.precisa_aviso }}', { type: 'boolean', operation: 'true', singleValue: true })),
  no('Montar texto do aviso', 'n8n-nodes-base.convertToFile', 1.1,
    { operation: 'toText', sourceProperty: 'relatorio', options: { fileName: 'aviso.txt' } }),
  no('Salvar aviso na pasta', 'n8n-nodes-base.readWriteFile', 1, {
    operation: 'write',
    fileName: "={{ $('Conferir códigos').first().json.aviso_caminho }}",
    options: {},
  }),
];
// Arruma a posição: o aviso fica numa linha de baixo
for (const x of nos.slice(8)) x.position = [x.position[0] - 220, 200];

const liga = (de, para, saida = 0) => {
  const c = (ligacoes[de] ??= { main: [] });
  while (c.main.length <= saida) c.main.push([]);
  c.main[saida].push({ node: para, type: 'main', index: 0 });
};
const ligacoes = {};
liga('Chegou plano na pasta', 'É PDF?');
liga('É PDF?', 'Abrir planilha Itaesbra (só leitura)');
liga('Abrir planilha Itaesbra (só leitura)', 'Ler Bobina Filha');
liga('Ler Bobina Filha', 'Abrir o plano');
liga('Abrir o plano', 'Ler texto do PDF');
liga('Ler texto do PDF', 'Conferir códigos');
liga('Conferir códigos', 'Mover o plano');
liga('Conferir códigos', 'Precisa cadastrar?');
liga('Precisa cadastrar?', 'Montar texto do aviso');
liga('Montar texto do aviso', 'Salvar aviso na pasta');

const fluxo = {
  name: 'Leitor de planos Itaesbra (teste)',
  nodes: nos,
  connections: ligacoes,
  settings: { executionOrder: 'v1' },
  pinData: {},
  id: 'FVjKccFOwD9PBYnt', // mesmo id do fluxo no n8n local: importar de novo substitui
};
fs.writeFileSync(path.join(__dirname, 'leitor_planos_itaesbra.json'), JSON.stringify(fluxo, null, 2) + '\n');
console.log('Gerado n8n/leitor_planos_itaesbra.json com', nos.length, 'blocos');
