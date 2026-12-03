// Confere os códigos do plano que chegou na pasta "1 - Novos" contra a aba Bobina Filha
// da planilha original da Itaesbra (só leitura) e decide para qual pasta o PDF vai.
const PASTA = '//mgserver/MG CENTRO DE SERVIÇOS/PCP/teste leitor de planos';

// Códigos já cadastrados (1ª coluna da aba Bobina Filha) com o N.No. MG (2ª coluna)
const cadastrados = {};
for (const linha of $('Ler Bobina Filha').all()) {
  const valores = Object.values(linha.json);
  const codigo = String(valores[0] ?? '').trim().toUpperCase();
  if (codigo) cadastrados[codigo] = String(valores[1] ?? '').trim();
}

const plano = $('Abrir o plano').first();
const arquivo = plano.binary?.data?.fileName ?? 'plano.pdf';
const texto = String($('Ler texto do PDF').first().json.text ?? '');
const codigos = [...new Set(texto.match(/\bMO[A-Z]{1,3}P?\d{3,5}\b/g) ?? [])];

const ja = codigos.filter(c => cadastrados[c]).map(c => `${c} (${cadastrados[c]})`);
const faltam = codigos.filter(c => !cadastrados[c]);

let situacao, pasta;
if (codigos.length === 0) {
  situacao = 'CONFERIR: nenhum código MORL/MOBL/MOTR encontrado no PDF';
  pasta = '3 - Precisa cadastrar';
} else if (faltam.length > 0) {
  situacao = 'PRECISA CADASTRAR';
  pasta = '3 - Precisa cadastrar';
} else {
  situacao = 'JÁ CADASTRADO';
  pasta = '2 - Já cadastrado';
}

const agora = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const relatorio = [
  `Plano: ${arquivo}`,
  `Conferido em: ${agora}`,
  `Resultado: ${situacao}`,
  '',
  `Precisam cadastrar: ${faltam.length ? faltam.join(', ') : 'nenhum'}`,
  `Já cadastrados: ${ja.length ? ja.join(', ') : 'nenhum'}`,
].join('\r\n');

// Caminhos no formato do Windows (\\mgserver\...) para o comando que move o PDF
const win = p => p.replace(/\//g, '\\').replace(/'/g, "''");
return [{ json: {
  arquivo,
  situacao,
  precisam_cadastrar: faltam.join(', '),
  ja_cadastrados: ja.join(', '),
  precisa_aviso: pasta === '3 - Precisa cadastrar',
  origem_win: win(`${PASTA}/1 - Novos/${arquivo}`),
  destino_win: win(`${PASTA}/${pasta}/${arquivo}`),
  aviso_caminho: `${PASTA}/${pasta}/${arquivo.replace(/\.pdf$/i, '')} - O QUE FALTA.txt`,
  relatorio,
} }];
