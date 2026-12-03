# 0003 — Planilha de acompanhamento preenchida a partir da pasta de planos do PCP

**Data:** 2026-12-03 · **Situação:** aceita (ligada na planilha em uso em 2026-12-03)

## Contexto
O PCP guarda os planos de corte do cliente numa árvore de pastas por ano, mês e dia, com
nomes escritos à mão e sem padrão (`02-10`, `2-10`, `03-03-2026`…). A planilha de
acompanhamento (uma aba por mês: data, bobina, lote, prazo, tipo do corte, peso, itens) parou
de ser preenchida porque copiar cada plano à mão toma tempo. O PCP quer mudar o mínimo no
jeito de trabalhar.

## Decisão
- **Busca a cada minuto** (*Schedule Trigger* + script PowerShell) por PDFs novos em
  **qualquer subpasta** da pasta de planos, sem depender do nome da pasta nem do arquivo.
  Um vigia de pasta recursivo (*Local File Trigger*) na árvore inteira pesaria na rede; listar
  os ~1.700 arquivos do ano leva meio segundo.
- "Novo" = criado ou alterado depois da data de início **e** fora do **registro** (CSV com cada
  PDF já tratado). Um PDF copiado de outro lugar guarda a data antiga de alteração, mas ganha
  data de criação nova: vale a mais recente. Arquivos alterados há menos de 20 s esperam a
  rodada seguinte (cópia ainda em andamento).
- Os dados saem **do texto do PDF** (mesma leitura do n8n): data do plano, bobina, lote,
  prazo (entrega mais cedo), peso e códigos. O **tipo do corte** segue a regra do PCP:
  rolo → CL1; blank até 550 mm → CT3, acima → CT1; bobina já na largura do item → sem CL;
  trapézio → CL+CT1+GL2. **Quando a regra não tem certeza, a célula fica amarela com um
  comentário explicando o motivo**, para o PCP conferir.
- **Gravação pelo Excel** (como na ADR 0001): fórmulas, formatação e o quadro de resumo de
  cada aba continuam iguais. Mês sem aba: a aba do último mês é copiada e esvaziada.
- **Planilha aberta por alguém = não grava nada**: o PDF continua fora do registro e é tentado
  de novo no minuto seguinte. O registro só é escrito depois de a planilha ser salva.
- **Sem linha repetida:** um plano com a mesma data, bobina, lote e pelo menos um item em comum
  com uma linha existente é anotado como "já estava na planilha" e não é lançado.
- **.zip** (o "baixar tudo" do e-mail salva assim): aberto numa pasta do lado da automação,
  nunca na pasta do PCP; a pasta com o nome do .zip marca que ele já foi aberto.
- Na aba nova, o **Total** do quadro de resumo passa a contar `B2:B1000` / `G2:G1000`
  (nas abas antigas ele apontava para linhas vazias e dava `#DIV/0!`).

## Consequências
- O PCP só precisa salvar o PDF original (não escaneado; solto ou em .zip) em qualquer subpasta,
  parar de digitar os planos e completar o que ficar amarelo ou vazio (tipo do corte duvidoso,
  observação).
- Plano corrigido salvo de novo com outra data ou outros itens vira uma linha nova.
- O Excel precisa estar instalado no PC que roda o n8n (mesma limitação da ADR 0001).
