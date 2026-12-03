// Para cada codigo "PRECISA CADASTRAR", acha a linha dele no texto do plano
// e separa: descricao, material, espessura/largura/comprimento com tolerancias.
const textos = $('Ler texto do PDF').all();
const pdfs = $('Abrir PDFs da entrada').all();
const num = s => Number(String(s).replace(/\./g, '').replace(',', '.'));
const saida = [];

for (const item of $input.all()) {
  if (item.json.situacao !== 'PRECISA CADASTRAR') continue;
  const codigo = item.json.codigo;
  const i = pdfs.findIndex(p => (p.binary?.data?.fileName ?? '') === item.json.arquivo);
  const texto = String(textos[Math.max(i, 0)].json.text ?? '');
  const bobina_mae = (texto.match(/\bBB-\d+\b/) ?? [''])[0];

  // Linha do item: "MOBL0001 345 B.TRAP. GMW...-CR420LA (ESP.1,20±0,06X345,0±0,3X565,0±0,3) 3 99% ..."
  const linha = texto.split('\n').find(l => l.trim().startsWith(codigo + ' ')) ?? '';
  const m = linha.match(/^\S+\s+[\d.,]+\s+(.*?)\s*\((?:ESP\.?)?\s*([^)]*)\)/i);
  const problema = motivo => saida.push({ json: { codigo, arquivo: item.json.arquivo, problema: motivo, linha } });
  if (!m) { problema('linha do item nao encontrada ou sem dimensoes entre parenteses'); continue; }

  let descricao = m[1].trim().replace(/^B\.?\s*TRAP\.?/i, 'Trapézio');
  const medidas = m[2].split(/X/i).map(parte => {
    const d = parte.trim().match(/^([\d.,]+)\s*(?:(?:±|\+\/-|\+-)\s*([\d.,]+)|\+\s*([\d.,]+)\s*-\s*([\d.,]+))?/);
    if (!d) return null;
    if (d[2]) return { valor: num(d[1]), sup: num(d[2]), inf: num(d[2]) };
    if (d[3]) return { valor: num(d[1]), sup: num(d[3]), inf: num(d[4]) };
    return { valor: num(d[1]), sup: null, inf: null };
  });

  if (medidas.length > 3) { problema('Trapezio (2 comprimentos): cadastrar a mao por enquanto'); continue; }
  if (medidas.length < 2 || medidas.some(x => !x || x.sup === null)) { problema('falta medida ou tolerancia no plano'); continue; }

  // Material = ultima palavra da descricao (sem " - 70/70" e sem a norma "GMW3032M-ST-S-")
  let material = descricao.split(' - ')[0].trim().split(/\s+/).pop();
  if (/^[A-Z]+\d+[A-Z]*-/.test(material)) material = material.split('-').pop();

  const [esp, larg, comp] = medidas;
  saida.push({ json: {
    codigo, arquivo: item.json.arquivo, bobina_mae, descricao, material,
    espessura: esp.valor, esp_tol_sup: esp.sup, esp_tol_inf: esp.inf,
    largura: larg.valor, larg_tol_sup: larg.sup, larg_tol_inf: larg.inf,
    comprimento: comp ? comp.valor : null, comp_tol_sup: comp ? comp.sup : null, comp_tol_inf: comp ? comp.inf : null,
  } });
}
return saida;
