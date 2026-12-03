#!/bin/sh
# Liga o n8n local com o bloco "Execute Command" e o gatilho de pasta liberados.
# Pastas que o n8n pode ler/gravar (separadas por ;):
#  - a pasta do projeto;
#  - a pasta de teste do PCP (onde chegam os planos);
#  - a pasta da planilha da Itaesbra (o fluxo só LÊ a planilha).
export N8N_RESTRICT_FILE_ACCESS_TO="C:/Users/rodrigo.lima/Projetos/FICHA DE CADASTRO AUTOMATICA;//mgserver/MG CENTRO DE SERVIÇOS/PCP/teste leitor de planos;//mgserver/MG CENTRO DE SERVIÇOS/ENGENHARIA/Códigos - Clientes e MG/030 - ITAESBRA"
export NODES_EXCLUDE="[]"
# O n8n abre um "ajudante" (task runner) chamando "node" pelo nome: a pasta do Node precisa estar no PATH
export PATH="/c/Users/rodrigo.lima/ferramentas/node:$PATH"
/c/Users/rodrigo.lima/ferramentas/node/node.exe /c/Users/rodrigo.lima/ferramentas/node/node_modules/n8n/bin/n8n start
