# Squad IA — projeto exportado

Time de IA de produto pronto para o [Claude Code](https://code.claude.com).

## Executar

Pré-requisito: Claude Code instalado (`claude` no terminal) e logado.

```bash
cd esta-pasta
chmod +x rodar.sh   # só na primeira vez
./rodar.sh <workflow> "briefing opcional"
```

Ou, dentro de uma sessão interativa do Claude Code aberta nesta pasta:

```
/rodar-workflow <workflow> briefing opcional
```

No Windows: `.\rodar.ps1 <workflow> "briefing opcional"`.

| Workflow | Nome | Comando |
|---|---|---|
| `discovery-ate-backlog` | Discovery até backlog | `./rodar.sh discovery-ate-backlog "seu briefing"` |

Os resultados ficam em `outputs/<workflow>/<data>/`: um arquivo por etapa, `00-briefing.md` e `RESUMO.md`.

## Estrutura

```
CLAUDE.md                        visão geral do squad
contexto/produto.md              contexto que todo agente lê
.claude/skills/<skill>/SKILL.md  métodos (também usáveis no dia a dia)
.claude/agents/<agente>.md       especialistas (subagentes)
.claude/commands/rodar-workflow.md  orquestrador
personas/<persona>.md            usuários sintéticos
workflows/<workflow>.md|.json    etapas e ordem
squad.json                       reimporte no estúdio para editar
```

## Como funciona

1. O comando lê `workflows/<workflow>.md`, que lista as fases e etapas na ordem das conexões do canvas.
2. Cada etapa vira uma chamada ao subagente definido, com as skills, as personas e os resultados das etapas anteriores.
3. Etapas da mesma fase rodam em paralelo; fases rodam em sequência.
4. No fim, o orquestrador escreve `RESUMO.md`.
