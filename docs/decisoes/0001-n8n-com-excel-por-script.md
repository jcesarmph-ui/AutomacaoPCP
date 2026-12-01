# 0001 — Fluxo no n8n, gravação na planilha pelo próprio Excel

**Data:** 2026-12-01 · **Situação:** aceita (provisória até a máquina virtual)

## Contexto
O cadastro de itens fica numa planilha `.xls` antiga com fórmulas e formatação em cada linha.
O n8n lê `.xls`, mas ao gravar recria o arquivo e perde fórmulas e formatação.

## Decisão
- O **n8n** faz a lógica: lê os planos de corte (PDF), confere os códigos na planilha e separa
  descrição, material, medidas e tolerâncias.
- A **gravação** é feita por um script PowerShell que comanda o Excel: copia a última linha
  (fórmulas e formato) e preenche só os campos de entrada, com o próximo número sequencial.
- O aviso por e-mail usa o bloco **Send Email** (SMTP) do n8n, desativado até existir uma conta
  de e-mail própria para as automações.

## Consequências
- Funciona apenas em Windows com Excel instalado. Na máquina virtual Linux, a gravação terá de
  ser refeita (outra biblioteca, outro formato de planilha ou uma API).
- O Outlook novo não aceita automação por script; por isso o aviso não usa o Outlook do PC.
