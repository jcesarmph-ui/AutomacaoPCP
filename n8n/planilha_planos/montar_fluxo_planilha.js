// Gera o fluxo do n8n "Planilha de planos Cliente": a cada minuto procura PDFs de plano
// novos na pasta ATUALIZAÇÃO do PCP, lê cada um e lança uma linha por plano na planilha
// "Planos Cliente.xlsx" (pelo Excel, para manter fórmulas e formatação).
// Uso:  node n8n/planilha_planos/montar_fluxo_planilha.js          -> fluxo oficial (pastas reais)
//       node n8n/planilha_planos/montar_fluxo_planilha.js teste    -> fluxo de teste (dados/teste_planilha)
//       node n8n/planilha_planos/montar_fluxo_planilha.js demo     -> demonstração na rede (planos contam como de hoje)
const fs = require('fs');
const path = require('path');

const MODO = process.argv[2] ?? 'oficial';   // oficial | teste | demo
const TESTE = MODO === 'teste';
const DEMO = MODO === 'demo';
const PROJETO = '<PASTA_DO_PROJETO>';
const AQUI = `${PROJETO}/n8n/planilha_planos`;
const CONFIG = { oficial: `${AQUI}/config.json`, teste: `${PROJETO}/dados/teste_planilha/config_teste.json`,
  demo: `${AQUI}/config_demo.json` }[MODO];
const FILA = { oficial: `${PROJETO}/dados/planilha_planos/fila.json`, teste: `${PROJETO}/dados/teste_planilha/fila.json`,
  demo: `${PROJETO}/dados/demo_planilha/fila.json` }[MODO];
const LISTA = '<LISTA_DE_NUMERACAO>.xls';
const ps = (script, args) =>
  `powershell -NoProfile -ExecutionPolicy Bypass -File "${AQUI}/${script}" ${args}`;

// Bloco "Montar linhas": o leitor do plano (ler_plano.js) + a parte que junta tudo
const leitor = fs.readFileSync(path.join(__dirname, 'ler_plano.js'), 'utf8')
  .replace(/^if \(typeof module.*$/m, '');
const montarLinhas = `${leitor}
// ---------- daqui para baixo: só no n8n ----------
// Largura de cada código na Lista de Numeração (para item sem largura no PDF)
const larguraNaLista = {};
for (const linha of $('Ler Bobina Filha').all()) {
  const chaves = Object.keys(linha.json);
  const kCodigo = chaves.find(k => /CLIENTE/i.test(k)) ?? chaves[0];
  const kLargura = chaves.find(k => /^Largura/i.test(k));
  const codigo = String(linha.json[kCodigo] ?? '').trim().toUpperCase();
  const largura = Number(String(linha.json[kLargura] ?? '').replace(',', '.'));
  if (codigo && largura) larguraNaLista[codigo] = largura;
}

// Cada PDF lido vira uma linha da planilha (mesma ordem dos blocos anteriores)
const caminhos = $('Separar os planos').all().map(i => i.json.caminho);
const textos = $('Ler texto do PDF').all().map(i => i.json.text ?? '');
const fila = textos.map((texto, i) => ({ arquivo: caminhos[i], ...lerPlano(texto, larguraNaLista) }));
return [{ json: { quantos: fila.length, fila: JSON.stringify(fila) } }];
`;

const separar = `// O script devolve uma lista JSON de PDFs novos: cada PDF vira um item.
// Lista vazia = nada novo: o fluxo para aqui até a próxima rodada.
const saida = String($json.stdout ?? '').trim();
const lista = saida ? JSON.parse(saida) : [];
return (Array.isArray(lista) ? lista : [lista]).map(x => ({ json: { caminho: x.caminho } }));
`;

const resumo = `// Mostra o que aconteceu com cada plano (aparece na tela de execuções do n8n)
const r = JSON.parse(String($json.stdout ?? '{}').trim() || '{}');
if (r.situacao !== 'gravado') return [{ json: r }];
return r.planos.map(p => ({ json: p }));
`;

let n = 0;
const no = (name, type, typeVersion, parameters, extra = {}) => ({
  parameters, id: `c3000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  name, type, typeVersion, position: [n * 220, 0], ...extra,
});

const nos = [
  no('A cada minuto', 'n8n-nodes-base.scheduleTrigger', 1.2,
    { rule: { interval: [{ field: 'minutes', minutesInterval: 1 }] } }),
  no('Procurar PDFs novos', 'n8n-nodes-base.executeCommand', 1,
    { command: ps('procurar_planos_novos.ps1', `-Config "${CONFIG}"`) },
    { notes: 'Qualquer subpasta e qualquer nome de arquivo. Ignora o que já está no registro.' }),
  no('Separar os planos', 'n8n-nodes-base.code', 2, { jsCode: separar }),
  no('Abrir os planos', 'n8n-nodes-base.readWriteFile', 1,
    { operation: 'read', fileSelector: '={{ $json.caminho }}', options: {} }),
  no('Ler texto do PDF', 'n8n-nodes-base.extractFromFile', 1, { operation: 'pdf', options: {} }),
  no('Abrir Lista Cliente (só leitura)', 'n8n-nodes-base.readWriteFile', 1,
    { operation: 'read', fileSelector: LISTA, options: {} },
    { executeOnce: true, notes: 'Só para achar a largura de item que o PDF não traz. Nada é gravado nela.' }),
  no('Ler Bobina Filha', 'n8n-nodes-base.extractFromFile', 1,
    { operation: 'xls', options: { sheetName: 'Lista de Numeração-Bobina Filha' } }),
  no('Montar linhas', 'n8n-nodes-base.code', 2, { jsCode: montarLinhas }),
  no('Preparar arquivo', 'n8n-nodes-base.convertToFile', 1.1,
    { operation: 'toText', sourceProperty: 'fila', options: { fileName: 'fila.json' } }),
  no('Salvar fila', 'n8n-nodes-base.readWriteFile', 1,
    { operation: 'write', fileName: FILA, options: {} }),
  no('Gravar na planilha', 'n8n-nodes-base.executeCommand', 1,
    { command: ps('gravar_na_planilha.ps1', `-Config "${CONFIG}" -Fila "${FILA}"`) },
    { notes: 'Pelo Excel. Planilha aberta por alguém = não grava e tenta de novo no próximo minuto.' }),
  no('Resumo', 'n8n-nodes-base.code', 2, { jsCode: resumo }),
];
// Segunda linha do desenho, a partir da Lista
nos.slice(5).forEach((x, i) => { x.position = [220 + i * 220, 220]; });

const ligacoes = {};
const liga = (de, para) => { ligacoes[de] = { main: [[{ node: para, type: 'main', index: 0 }]] }; };
for (let i = 0; i < nos.length - 1; i++) liga(nos[i].name, nos[i + 1].name);

// Botão para rodar na hora (pela tela do n8n ou pelo "n8n execute"), sem esperar o minuto
const manual = no('Testar agora', 'n8n-nodes-base.manualTrigger', 1, {});
manual.position = [0, -160];
nos.push(manual);
liga('Testar agora', 'Procurar PDFs novos');

const fluxo = {
  name: { oficial: 'Planilha de planos Cliente', teste: 'Planilha de planos Cliente (teste)',
    demo: 'Planilha de planos Cliente (demonstração)' }[MODO],
  nodes: nos,
  connections: ligacoes,
  settings: { executionOrder: 'v1' },
  pinData: {},
  // importar de novo substitui o mesmo fluxo
  id: { oficial: 'PlanPlanosItaes1', teste: 'PlanPlanosTeste1', demo: 'PlanPlanosDemo01' }[MODO],
};
const saida = path.join(__dirname, { oficial: 'fluxo_planilha_planos.json',
  teste: 'fluxo_planilha_planos_teste.json', demo: 'fluxo_planilha_planos_demo.json' }[MODO]);
fs.writeFileSync(saida, JSON.stringify(fluxo, null, 2) + '\n');
console.log('Gerado', path.basename(saida), 'com', nos.length, 'blocos');
