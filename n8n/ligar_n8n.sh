#!/bin/sh
# Liga o n8n local com acesso so a pasta do projeto e com o bloco "Execute Command" liberado.
export N8N_RESTRICT_FILE_ACCESS_TO="C:/Users/rodrigo.lima/Projetos/FICHA DE CADASTRO AUTOMATICA"
export NODES_EXCLUDE="[]"
/c/Users/rodrigo.lima/ferramentas/node/node.exe /c/Users/rodrigo.lima/ferramentas/node/node_modules/n8n/bin/n8n start
