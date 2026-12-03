<div align="center">

# 📋 Ficha de Cadastro Automática

![n8n](https://img.shields.io/badge/n8n-EA4B71?style=for-the-badge&logo=n8n&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![PowerShell](https://img.shields.io/badge/PowerShell-5391FE?style=for-the-badge&logo=powershell&logoColor=white)
![Excel](https://img.shields.io/badge/Excel-217346?style=for-the-badge&logo=microsoftexcel&logoColor=white)
![Claude Code](https://img.shields.io/badge/Claude_Code-D97757?style=for-the-badge&logo=anthropic&logoColor=white)
![Status](https://img.shields.io/badge/status-em_desenvolvimento-ffd54f?style=for-the-badge)

**Automação que lê planos de corte em PDF, confere se cada item já está cadastrado
e cadastra sozinha os itens novos na lista de numeração, avisando quem precisa conferir.**

**Leitor de planos em operação de teste:** o plano salvo numa pasta da rede é conferido
sozinho em segundos e separado em *já cadastrado* ou *precisa cadastrar*.

</div>

---

## 🧭 Navegação
[Visão Geral](#-visão-geral) · [Leitor de planos](#-leitor-de-planos-pela-pasta-da-rede) · [Cadastro completo](#️-como-funciona-cadastro-completo) · [Regras de leitura](#-regras-de-leitura-do-plano) · [Arquitetura](#️-arquitetura) · [Roteiro](#️-roteiro) · [Histórico](#-histórico)

## 🔎 Visão Geral

| ❌ Problema | 💡 Solução | ✅ Resultado |
|---|---|---|
| Cada plano de corte recebido exige conferir à mão se o item existe na lista de numeração | O fluxo lê o texto do PDF e procura cada código na lista | Conferência em segundos, sem digitação |
| Item novo é cadastrado copiando medidas e tolerâncias do plano, linha por linha | Espessura, largura, comprimento e tolerâncias são extraídos da descrição do plano | Cadastro sem erro de digitação, com o próximo número sequencial |
| Quem precisa conferir o cadastro depende de alguém avisar | Aviso automático com a tabela do que entrou | Registro do que foi cadastrado e quando |

```mermaid
mindmap
  root((Ficha de Cadastro Automática))
    Entrada
      Plano de corte em PDF
      Lista de numeração
    Conferência
      Código já existe
      Código novo
    Cadastro
      Medidas e tolerâncias
      Material e descrição
      Próximo número sequencial
    Aviso
      E-mail com a tabela
      Itens para conferir
```

## 📂 Leitor de planos pela pasta da rede

Primeira etapa em uso de teste: **só confere**, sem gravar nada na lista de numeração.
O plano que chega por e-mail é salvo numa pasta da rede, e o fluxo dispara sozinho, sem
ninguém clicar em nada.

```mermaid
sequenceDiagram
    autonumber
    participant PCP as 🧑‍💼 PCP (outro PC)
    participant N as 📁 1 - Novos
    participant F as 🔁 n8n (PC da rede)
    participant L as 📊 Lista de numeração
    participant R as 📁 2 - Já cadastrado / 3 - Precisa cadastrar
    PCP->>N: salva o PDF do plano
    N-->>F: arquivo novo detectado
    F->>L: lê a aba Bobina Filha (só leitura)
    F->>F: acha os códigos do plano e confere
    F->>R: move o PDF para a pasta do resultado
    F->>R: relatório "O QUE FALTA" (quando falta código)
    PCP->>R: vê o resultado
```

| Pasta | O que aparece nela |
|---|---|
| `1 - Novos` | Onde o plano é salvo. Fica vazia: cada PDF sai daqui em segundos |
| `2 - Já cadastrado` | Planos em que **todos** os códigos já existem na lista |
| `3 - Precisa cadastrar` | Planos com **pelo menos um** código novo (ou sem código legível), com o relatório ao lado |

<details>
<summary><b>Exemplo de relatório gerado (plano fictício de teste)</b></summary>

```
Plano: TESTE 2 - sem clicar (MOBL9998).pdf
Conferido em: 03/12/2026, 11:03:30
Resultado: PRECISA CADASTRAR

Precisam cadastrar: MOBL9998
Já cadastrados: MOBL0157 (30-725)
```

</details>

- **Tempo de resposta:** cerca de 20 segundos entre salvar o PDF e ele aparecer na pasta do resultado.
- **Vários códigos no mesmo plano:** cada um é conferido; os já cadastrados aparecem com o número da lista.
- **Lista de numeração intocada:** a planilha original é aberta só para leitura.
- **Sempre ligado:** o fluxo fica publicado no n8n e vigia a pasta continuamente; plano salvo com o PC desligado é conferido quando ele volta.

## ⚙️ Como funciona (cadastro completo)

```mermaid
flowchart LR
    A[📄 Plano de corte<br/>PDF] --> B[Ler texto<br/>do PDF]
    L[📊 Lista de<br/>numeração] --> C
    B --> C{Código<br/>já existe?}
    C -- sim --> D[✅ Já cadastrado<br/>mostra o número]
    C -- não --> E[Separar descrição,<br/>material e medidas]
    E --> F[📝 Cadastrar na<br/>planilha]
    F --> G[✉️ Avisar por<br/>e-mail]
```

1. **Leitura:** a lista de numeração e os planos de corte da pasta de entrada são abertos pelo fluxo.
2. **Conferência:** os códigos de item do plano são procurados na lista. O resultado é *já cadastrado* (com o número) ou *precisa cadastrar*.
3. **Montagem:** cada item novo tem a linha do plano separada em descrição, material, espessura, largura e comprimento, cada um com a sua tolerância.
4. **Cadastro:** a última linha da planilha é copiada (fórmulas e formatação) e os campos de entrada são preenchidos com o próximo número sequencial. Código repetido nunca é cadastrado duas vezes.
5. **Aviso:** um e-mail lista o que entrou e o que precisa de conferência humana.

## 📐 Regras de leitura do plano

<details>
<summary><b>Exemplo de linha e o que sai dela</b></summary>

Linha do plano (dados fictícios):

```
MOBL9999 345 BLANK NORMA-ST-S-CR420LA (ESP.1,20±0,06X345,0±0,3X565,0+1-0) 3 99%
```

| Campo | Valor extraído |
|---|---|
| Código | `MOBL9999` |
| Descrição | `BLANK NORMA-ST-S-CR420LA` (a do plano, sem as dimensões) |
| Material | `CR420LA` (última parte da descrição) |
| Espessura | 1,20 mm, tolerância +0,06 / −0,06 |
| Largura | 345,0 mm, tolerância +0,3 / −0,3 |
| Comprimento | 565,0 mm, tolerância +1 / −0 |
| Tipo | **Chapa** (tem comprimento); sem comprimento vira **Bobina** |

</details>

- Tolerância simétrica (`±0,3`) e assimétrica (`+1-0`) são reconhecidas.
- Item com dois comprimentos (trapézio) ou sem tolerância **não é cadastrado**: vai para conferência humana.

## 🏗️ Arquitetura

```mermaid
flowchart TB
    subgraph n8n["🔁 n8n (lógica)"]
      R[Ler arquivos] --> X[Extrair PDF e planilha]
      X --> K[Code: conferir códigos]
      K --> M[Code: montar cadastro]
    end
    subgraph win["🪟 Windows (gravação)"]
      P[Script PowerShell] --> XL[(Excel:<br/>lista de numeração)]
    end
    M -- arquivo JSON --> P
    P -- resultado --> E[✉️ Send Email]
```

| Tecnologia | Aplicação no projeto |
|---|---|
| **n8n** (instalado num PC da rede) | Orquestração do fluxo: leitura de arquivos, extração de PDF e planilha, aviso por e-mail |
| **Local File Trigger** do n8n | Disparo automático quando um plano novo chega à pasta da rede (com *polling*, que funciona em pasta compartilhada) |
| **JavaScript** (blocos Code) | Conferência dos códigos e separação de medidas e tolerâncias com expressões regulares |
| **PowerShell** | Movimentação do PDF para a pasta do resultado; gravação na planilha pelo Excel, preservando fórmulas e formatação |
| **JSON** | Troca de dados entre o n8n e o script de gravação; cópia versionada do fluxo |
| **Microsoft Edge** (sem janela) | Geração de planos de corte fictícios em PDF para os testes |

Decisões registradas em [`docs/decisoes/`](docs/decisoes/).

## 🛠️ Como foi desenvolvido
- Desenvolvido com **Claude Code**, bloco a bloco, com cada etapa do fluxo testada antes da próxima.
- Testes com item fictício injetado no texto do plano (*pin data* do n8n), sem depender de um plano real novo.
- Gravação testada sempre em cópia da planilha, nunca na lista em uso.
- Leitor de planos testado com **plano fictício em PDF** (um código existente e um inventado),
  gerado automaticamente, e com o fluxo publicado recebendo o arquivo sem nenhum clique.

## 🗺️ Roteiro
- [x] Ler planos de corte em PDF e a lista de numeração
- [x] Conferir se cada código já está cadastrado
- [x] Separar descrição, material, medidas e tolerâncias
- [x] Cadastrar itens novos com o próximo número sequencial
- [x] Conferência automática ao salvar o plano numa pasta da rede, sem clique
- [x] Resultado separado em pastas, com relatório do que falta cadastrar
- [x] Fluxo publicado, vigiando a pasta continuamente
- [ ] Aviso ativo para quem recebe o plano (hoje o resultado é visto na pasta)
- [ ] Aviso por e-mail com conta própria das automações
- [ ] Itens com dois comprimentos (trapézio) e segunda operação
- [ ] Número da bobina-mãe preenchido automaticamente
- [ ] Execução em servidor Linux, com gravação sem depender do Excel
- [ ] Receber o plano direto do e-mail
- [ ] Ficha de cadastro técnico com aprovação digital para clientes esporádicos

## 📁 Estrutura do repositório
```
├── n8n/
│   ├── leitor_planos_itaesbra.json    # leitor de planos: pasta da rede → conferência → pastas de resultado
│   ├── conferir_codigos_pasta.js      # bloco Code do leitor: confere e decide a pasta
│   ├── montar_fluxo_leitor.js         # monta o .json do leitor a partir do código acima
│   ├── criar_pdf_teste.js             # gera um plano de corte fictício para teste
│   ├── conferir_plano_itaesbra.json   # fluxo completo do n8n (com cadastro)
│   ├── montar_cadastro.js             # bloco Code: separa medidas e tolerâncias
│   ├── cadastrar_itaesbra.ps1         # grava os itens novos na planilha pelo Excel
│   ├── ligar_n8n.sh
│   └── ligar_n8n_escondido.vbs        # liga o n8n sem janela na inicialização do Windows
└── docs/decisoes/                     # decisões de arquitetura (ADR)
```

## 📜 Histórico

| Data | Etapa |
|---|---|
| 2026-12-01 | Fluxo de conferência e cadastro montado e testado em cópia da lista de numeração |
| 2026-12-03 | Leitor de planos pela pasta da rede: disparo automático, resultado em pastas com relatório, fluxo publicado e testado com plano fictício |

## 🎯 Competências
Automação de processos com **n8n** · extração de dados de PDF · expressões regulares · integração entre ferramentas (n8n ↔ PowerShell ↔ Excel) · desenho de fluxos com conferência humana.

---

<div align="center">

**Do plano de corte à lista de numeração, sem digitação: o que dependia de alguém conferir e copiar passa a acontecer sozinho, com registro.**

</div>
