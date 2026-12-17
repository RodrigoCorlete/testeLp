# Squad IA

Estúdio visual para montar o seu time de IA de produto e executá-lo no Claude Code com um único comando.

| Peça | O que é | Vira no projeto exportado |
|---|---|---|
| **Skills** | Métodos que você domina, escritos como instruções (discovery, gestão de backlog…) | `.claude/skills/<skill>/SKILL.md` |
| **Agentes** | Especialistas com papel definido no seu contexto | `.claude/agents/<agente>.md` (subagentes) |
| **Personas sintéticas** | Usuários simulados: perfil, objetivos, dores, jeito de falar | `personas/<persona>.md` |
| **Workflows** | Canvas onde você liga as peças em etapas, como um fluxograma | `workflows/<workflow>.md` + `.json` |
| Contexto do produto | O que todo agente lê antes de cada etapa | `contexto/produto.md` |

## Usar o estúdio

Abra `index.html` no navegador (funciona com duplo clique, sem instalar nada) ou publique a pasta no GitHub Pages/Hostinger. Tudo fica salvo no próprio navegador. Ele já vem com um squad de exemplo (discovery até backlog) para você editar.

No canvas do workflow:

- arraste um **agente** da paleta para criar uma etapa;
- solte **skills** e **personas** em cima de uma etapa (ou selecione a etapa e clique no item);
- arraste a bolinha da direita de uma etapa até a próxima para conectar;
- clique numa etapa para definir título, tarefa e nome do arquivo de resultado. Marque **"uma execução por persona"** para, por exemplo, fazer uma entrevista separada com cada persona;
- `Del` remove a etapa ou conexão selecionada; a roda do mouse dá zoom; **Organizar** arruma as etapas em colunas por fase.

O estúdio impede ciclos e mostra a ordem de execução: etapas sem dependência entre si ficam na mesma fase e rodam em paralelo.

## Executar

1. Na aba **Exportar e executar**, baixe o `.zip` ou salve direto numa pasta (Chrome/Edge).
2. Com o [Claude Code](https://code.claude.com/docs) instalado e logado, rode na pasta exportada:

```bash
./rodar.sh discovery-ate-backlog "por que as pessoas abandonam o app nas primeiras semanas"
```

Ou, numa sessão interativa do Claude Code aberta na pasta: `/rodar-workflow discovery-ate-backlog <briefing>`. No Windows: `.\rodar.ps1 discovery-ate-backlog "briefing"`.

O comando `/rodar-workflow` é o orquestrador: lê o workflow, cria `outputs/<workflow>/<data>/`, chama o subagente de cada etapa com as skills, as personas e os resultados das etapas anteriores, espera cada fase terminar e no fim grava `RESUMO.md`.

```
outputs/discovery-ate-backlog/2026-12-17_1524/
  00-briefing.md
  01-enquadramento.md
  02-entrevista--marina.md
  02-entrevista--seu-jorge.md
  02-entrevista--lucas.md
  03-sintese.md
  04-oportunidades.md
  05-backlog.md
  RESUMO.md
```

A pasta [`exemplo-exportado/`](exemplo-exportado) mostra o projeto gerado a partir do squad de exemplo.

## Sem navegador

```bash
node scripts/exportar.js squad.json pasta-destino   # a partir de um squad.json
node scripts/exportar.js pasta-destino              # squad de exemplo
```

## Observações

- `rodar.sh` passa as permissões necessárias na linha de comando (ler arquivos, chamar subagentes, gravar resultados). O `.claude/settings.json` exportado só vale depois que você abre o Claude Code uma vez na pasta e confia nela.
- Falas de personas são simuladas: os agentes são instruídos a sinalizar isso e a tratar o que sai delas como hipótese a validar com usuários reais.
- Exporte de novo sempre que mudar algo no estúdio. O `squad.json` vai junto no `.zip` para você reimportar e continuar editando.

## Estrutura do código

```
index.html        estúdio
css/app.css
js/seed.js        squad de exemplo
js/store.js       estado salvo no navegador
js/canvas.js      canvas do workflow
js/exporter.js    gera o projeto do Claude Code (usado no navegador e no Node)
js/zip.js         gerador de .zip sem dependências
js/app.js         telas
scripts/exportar.js
```
