// Lê o texto de UM plano de corte da Cliente (como o bloco "Extract from File" do n8n devolve)
// e monta a linha da planilha "Planos Cliente.xlsx".
// Este arquivo é colado dentro do bloco Code do n8n pelo montador (montar_fluxo_planilha.js)
// e também é usado pelos testes (testes/testar_ler_plano.js).
//
// larguraNaLista: { 'MOBL0044': 1040, ... } — largura de cada código na Lista de Numeração
// (usada quando o PDF não traz a largura do item).

// Data com ou sem zero na frente ("05/03/2026" ou "24/9/2026": o modelo de plano mudou em 2026)
const DATA = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/;

// "2.566,00" -> 2566 ; "1.000" -> 1000 (layout de dez/2026) ; "1290" -> 1290
function numeroBR(t) {
  const s = String(t);
  if (/,/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return Number(s);
}

function paraISO(dd, mm, aaaa) {
  return `${aaaa}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

// Regra do Tipo do Corte para UM item (regra passada pelo PCP em 2026-12-03):
//  - rolo (MORL...)                          -> CL1
//  - trapézio                                -> CL+CT1+GL2
//  - blank/chapa: largura até 550 mm -> CT3, acima -> CT1
//  - bobina JÁ na largura do item: não passa no CL, vai direto para o CT
function tipoDoItem(item, larguraBobina) {
  if (item.largura == null) {
    return { partes: [], duvida: `largura do ${item.codigo} não está no plano nem na Lista de Numeração` };
  }
  const direto = larguraBobina != null && item.largura === larguraBobina;
  if (/TRAP/i.test(item.descricao)) {
    return direto
      ? { partes: ['CT1', 'GL2'], duvida: `trapézio ${item.codigo} com a bobina já na largura (${item.largura} mm): conferir` }
      : { partes: ['CL', 'CT1', 'GL2'] };
  }
  if (item.codigo[2] === 'R') return { partes: ['CL'] };
  const ct = item.largura <= 550 ? 'CT3' : 'CT1';
  return { partes: direto ? [ct] : ['CL', ct] };
}

// Junta os itens do plano num Tipo do Corte só (ex.: rolo + blank -> CL+CT3)
function tipoDoPlano(itens, larguraBobina) {
  const partes = new Set();
  const duvidas = [];
  for (const item of itens) {
    const t = tipoDoItem(item, larguraBobina);
    t.partes.forEach(p => partes.add(p));
    if (t.duvida) duvidas.push(t.duvida);
  }
  const cts = ['CT1', 'CT3'].filter(c => partes.has(c));
  if (cts.length > 1) duvidas.push('itens vão para máquinas diferentes (CT1 e CT3): conferir');
  if (!partes.size) return { tipo: '', duvidas };
  if (partes.size === 1 && partes.has('CL')) return { tipo: 'CL1', duvidas };
  const tipo = [partes.has('CL') ? 'CL' : null, ...cts, partes.has('GL2') ? 'GL2' : null]
    .filter(Boolean).join('+');
  return { tipo, duvidas };
}

function lerPlano(texto, larguraNaLista = {}) {
  // "(2 montagens)" no meio da linha da bobina (layout de dez/2026) atrapalha a leitura: sai
  const linhas = String(texto).split('\n')
    .map(l => l.replace(/\(\s*\d+\s+montage(m|ns)\s*\)/i, ' ').replace(/\s+/g, ' ').trim());
  const problemas = [];

  // Cabeçalho: "BB-4642 533152/001 684036 1000 2500" = bobina, lote IEB, OV-Benef, largura, peso
  // (às vezes falta o lote IEB: "RL-9688 5330140301 240 1290")
  let bobina = '', lote = '', larguraBobina = null, peso = null;
  // (a bobina às vezes é um rolo com código MO: "MORL1532 540004001 368 mm 4480")
  // Layout de dez/2026: a entrega vem no fim da linha da bobina:
  //   "BB-4642 563345/001 1844060 1.000 8.030 07/12/2026"
  // (linha com "%" é item, não bobina)
  let entregaCab = '';
  const kCab = linhas.findIndex(l => !/%/.test(l) &&
    /^([A-Z]{2,4}-\d+|MO[A-Z]{1,3}P?\d{3,5})\s+\S+\s+.*\d+(\s+mm)?\s+[\d.,]+(\s+\d{1,2}\/\d{1,2}\/\d{4})?$/i.test(l));
  const cab = kCab >= 0 ? linhas[kCab] : null;
  if (cab) {
    // alguns planos escrevem a largura com "mm" ("BB-2044 557912/001 508381 1200 mm 13240")
    const p = cab.split(/\s+/).filter(x => !/^mm$/i.test(x));
    const d = p[p.length - 1].match(DATA);
    if (d) { entregaCab = paraISO(d[1], d[2], d[3]); p.pop(); }
    bobina = p[0];
    peso = numeroBR(p[p.length - 1]);
    larguraBobina = numeroBR(p[p.length - 2]);
    lote = p[p.length - 3];
  } else {
    problemas.push('não achei a linha da bobina (BOBINA / LOTE / OV / Largura / Peso)');
  }

  // Tabela dos itens: entre "P. Liquido" (ou "P. líquido (kg)") e "Cortes"
  const iIni = linhas.findIndex(l => /P\. ?l[ií]quido/i.test(l));
  const iFim = linhas.findIndex((l, k) => k > iIni && /^Cortes/i.test(l));
  const naTabela = k => iIni >= 0 && k > iIni && (iFim < 0 || k < iFim);

  // Data do plano: a linha que tem só uma data, fora da tabela dos itens
  // (a posição dela muda de um PDF para outro)
  let dataPlano = '';
  const soData = new RegExp('^' + DATA.source + '$');
  const kData = linhas.findIndex((l, k) => soData.test(l) && !naTabela(k));
  if (kData >= 0) {
    const m = linhas[kData].match(DATA);
    dataPlano = paraISO(m[1], m[2], m[3]);
  } else if (kCab > 0) {
    // layout de dez/2026: a data do plano fica no fim da linha do material, antes da bobina
    // ("MS50002 LAC340Y410T 2,00 mm 1.000 mm 03/12/2026")
    for (const l of linhas.slice(0, kCab)) {
      const m = l.match(DATA);
      if (m) { dataPlano = paraISO(m[1], m[2], m[3]); break; }
    }
  }
  if (!dataPlano) problemas.push('não achei a data do plano');

  // Itens: "MORL0790 532" (a largura pode vir na linha de baixo) e, depois, a descrição.
  // Linhas sem código MO (ex.: "FITA FINA") não são itens do cliente e ficam de fora.
  const itens = [];
  for (let i = 0; i < linhas.length; i++) {
    if (i === kCab) continue;   // bobina com código MO não é item
    // layout de dez/2026: tudo numa linha só ("MORL4586 165 ROLO ACO ... 4 66% 5.300")
    // (largura acima de 999 vem com ponto: "MOBL0141 1.140 BL.RE...")
    const numaLinha = linhas[i].match(/^(MO[A-Z]{1,3}P?\d{3,5})\s+(\d{1,3}(?:\.\d{3})*)\s+(\D.*)$/);
    const m = numaLinha ?? linhas[i].match(/^(MO[A-Z]{1,3}P?\d{3,5})(?:\s+(\d+))?$/);
    if (!m) continue;
    let largura = m[2] ? numeroBR(m[2]) : null;
    let j = i + 1;
    if (!numaLinha && largura == null && /^\d+$/.test(linhas[j] ?? '')) largura = Number(linhas[j++]);
    const descricao = numaLinha ? m[3] : (linhas[j] ?? '');
    const codigo = m[1];
    if (largura == null && larguraNaLista[codigo] != null) largura = Number(larguraNaLista[codigo]);
    itens.push({ codigo, largura, descricao });
  }
  if (!itens.length) problemas.push('nenhum código MO... encontrado no plano');

  // Prazo de Entrega: a data mais cedo da tabela dos itens (entre "P. Liquido" e "Cortes";
  // no modelo novo a data às vezes cai na linha de baixo do item)
  const prazos = [];
  for (const l of linhas.filter((_, k) => naTabela(k))) {
    for (const d of l.matchAll(new RegExp(DATA.source, 'g'))) prazos.push(paraISO(d[1], d[2], d[3]));
  }
  // layout de dez/2026: a entrega fica na linha da bobina, não na tabela
  if (!prazos.length && entregaCab) prazos.push(entregaCab);
  prazos.sort();
  const prazo = prazos[0] ?? '';
  const prazoConferir = [];
  if (itens.length && !prazo) prazoConferir.push('o plano não traz data de entrega');
  if (prazo && dataPlano && prazo < dataPlano) prazoConferir.push('a entrega no plano é antes da data do plano');

  const { tipo, duvidas } = tipoDoPlano(itens, larguraBobina);
  return {
    data_plano: dataPlano,          // coluna A
    bobina,                         // coluna B
    lote,                           // coluna C
    prazo,                          // coluna D
    tipo_corte: tipo,               // coluna E
    tipo_corte_conferir: duvidas,   // se tiver algo: coluna E em amarelo, com comentário
    prazo_conferir: prazoConferir,  // se tiver algo: coluna D em amarelo, com comentário
    peso,                           // coluna G
    itens: [...new Set(itens.map(i => i.codigo))], // colunas J, K, L...
    largura_bobina: larguraBobina,
    problemas,
  };
}

if (typeof module !== 'undefined') module.exports = { lerPlano, tipoDoPlano };
