# 0002 — Planos entram por uma pasta da rede, conferidos por um n8n local

**Data:** 2026-12-03 · **Situação:** aceita (provisória até a máquina virtual ou a nuvem Microsoft)

## Contexto
Os planos de corte chegam por e-mail em outro computador. Sem conta de e-mail própria para as
automações, o fluxo não tem como ler a caixa de entrada. A resposta "já cadastrado / precisa
cadastrar" precisa chegar em segundos, sem ninguém disparar o fluxo à mão.
A instância do n8n na nuvem não alcança a rede interna: não lê pastas da rede nem a planilha.

## Decisão
- Quem recebe o plano **salva o PDF numa pasta da rede** (`1 - Novos`).
- Um **n8n instalado num PC da rede** vigia essa pasta (*Local File Trigger*, com *polling*) e
  dispara a conferência assim que o arquivo termina de ser gravado.
- A lista de numeração original é **somente lida**; nada é gravado nela nesta etapa.
- O resultado aparece **no próprio lugar do PDF**: ele é movido para `2 - Já cadastrado` ou
  `3 - Precisa cadastrar`, com um relatório em texto ao lado listando os códigos que faltam.
- Uma cópia do fluxo fica guardada na conta do n8n na nuvem (desligada) e no repositório.

## Consequências
- O PC que roda o n8n precisa ficar ligado; com ele desligado, os planos esperam na pasta e são
  conferidos quando ele voltar.
- Sem aviso ativo (sem e-mail e sem Teams): o resultado é visto nas pastas e no histórico de
  execuções do n8n.
- Para não depender de um PC ligado: máquina virtual dentro da rede ou pasta no OneDrive/SharePoint
  (exige liberação do administrador da Microsoft).
