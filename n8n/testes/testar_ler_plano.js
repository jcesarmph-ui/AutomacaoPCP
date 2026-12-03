// Confere o leitor do plano contra as linhas que o PCP digitou à mão.
// Uso: node n8n/testes/testar_ler_plano.js textos.json esperado.json
//  textos.json   = saída de texto_pdf_como_n8n.mjs (arquivo -> texto)
//  esperado.json = lista de linhas da planilha {A,B,C,D,E,G,itens}
const { lerPlano } = require('../planilha_planos/ler_plano.js');
const textos = require(require('path').resolve(process.argv[2]));
const esperado = require(require('path').resolve(process.argv[3]));
let ok = 0, dif = 0;
for (const [arquivo, texto] of Object.entries(textos)) {
  const p = lerPlano(texto);
  // acha a linha do PCP com a mesma bobina e os mesmos itens
  const e = esperado.find(x => x.B === p.bobina && x.C === p.lote && x.itens.join() === p.itens.join())
    ?? esperado.find(x => x.B === p.bobina && x.C === p.lote);
  if (!e) { console.log('SEM PAR NA PLANILHA:', arquivo, JSON.stringify(p)); dif++; continue; }
  const campos = { A: p.data_plano, C: p.lote, D: p.prazo, E: p.tipo_corte, G: String(p.peso) };
  const erros = Object.entries(campos).filter(([k, v]) => String(e[k]) !== String(v))
    .map(([k, v]) => `${k}: PCP="${e[k]}" leitor="${v}"`);
  const amarelo = p.tipo_corte_conferir.length ? `  [AMARELO: ${p.tipo_corte_conferir.join('; ')}]` : '';
  if (erros.length || p.problemas.length || amarelo) {
    console.log(`${arquivo}: ${erros.join(' | ')} ${p.problemas.join('; ')}${amarelo}`);
  }
  if (erros.length) dif++; else ok++;
}
console.log(`\n${ok} iguais, ${dif} diferentes`);
