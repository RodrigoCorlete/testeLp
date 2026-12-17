---
description: Executa um workflow do Squad IA (etapas, agentes, skills e personas) e grava os resultados em outputs/
argument-hint: <workflow> [briefing]
allowed-tools: Read, Write, Edit, Glob, Grep, Task, Agent, Bash(mkdir:*), Bash(date:*), Bash(ls:*)
---

# Orquestrador do Squad IA

Você é o orquestrador. Execute o workflow pedido, etapa por etapa, delegando cada etapa ao subagente definido nela. Você coordena: quem produz o conteúdo de cada etapa é o subagente.

Argumentos recebidos: `$ARGUMENTS`

## 1. Preparar

1. A primeira palavra dos argumentos é o identificador do workflow; o restante, se houver, é o briefing desta execução.
   - Sem identificador: liste os arquivos `workflows/*.md` com o título de cada um, explique como chamar e pare.
   - Se `workflows/<id>.md` não existir: diga quais existem e pare.
2. Leia `workflows/<id>.md` inteiro. Ele define as fases e, para cada etapa: agente, skills, personas, entradas, saída e tarefa.
3. Leia `contexto/produto.md`.
4. Rode `date +%Y-%m-%d_%H%M` e crie a pasta `outputs/<id>/<data>/` com `mkdir -p`. Daqui em diante ela é a PASTA.
5. Grave `PASTA/00-briefing.md` com: o briefing desta execução (ou o briefing padrão do workflow, se nenhum foi passado), data e hora, e a lista de etapas planejadas.

## 2. Executar as fases

Para cada fase, na ordem do arquivo:

- Dispare **na mesma resposta** uma chamada da ferramenta de subagentes (Task/Agent) para cada etapa da fase, para que rodem em paralelo. Etapa marcada como "uma execução por persona" vira uma chamada por persona, cada uma com o seu arquivo de saída.
- Use como `subagent_type` o nome do agente da etapa (o valor entre crases em **Agente**).
- Monte o prompt de cada chamada com o modelo abaixo, preenchendo os caminhos completos (sempre dentro da PASTA para entradas e saídas).
- Espere todas as chamadas da fase terminarem antes de começar a próxima.
- Confira que cada arquivo de saída existe e não está vazio. Se faltar, chame o mesmo agente mais uma vez pedindo só a gravação. Se falhar de novo, registre a falha e siga; as etapas que dependiam dela recebem esse aviso no prompt.

Modelo de prompt para cada etapa:

```
Você está executando a etapa <N> — "<título>" do workflow "<nome do workflow>".

Briefing desta execução: <briefing>
Contexto do produto: contexto/produto.md

Skills que você deve ler por completo e seguir: <caminhos das skills, ou "nenhuma">
Personas sintéticas desta etapa: <caminhos das personas, ou "nenhuma">
<se for uma execução por persona: "Nesta execução, trabalhe apenas com a persona <caminho>.">
Arquivos de entrada (resultados de etapas anteriores): <caminhos dentro da PASTA, ou "nenhum; use o briefing">

Tarefa:
<texto da tarefa, copiado na íntegra>

Salve o resultado em: <PASTA>/<arquivo de saída>
Ao terminar, responda só com o caminho salvo e as principais conclusões, em até 5 linhas.
```

## 3. Fechar

Grave `PASTA/RESUMO.md` com:
- nome do workflow, briefing, data e hora;
- tabela das etapas: número, título, agente, arquivo(s) gerado(s) e status (ok ou falhou);
- as principais conclusões de cada etapa (a partir das respostas dos subagentes);
- próximos passos sugeridos e o lembrete de que falas de personas são simuladas.

Responda ao usuário com o caminho da PASTA, a lista de arquivos gerados e as 3 a 5 conclusões mais importantes.

## Regras

- Não pule, junte, reordene nem invente etapas: siga o arquivo do workflow.
- Não escreva o conteúdo das etapas você mesmo; se um subagente não estiver disponível, avise e pare antes de começar.
- Só grave arquivos dentro de `outputs/`.
