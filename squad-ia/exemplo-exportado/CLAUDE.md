# Squad IA — Caixa Certo (exemplo)

Este projeto é o time de IA de produto montado no Squad IA. O contexto do produto está em `contexto/produto.md`.

- Skills (métodos): `.claude/skills/` — `discovery-de-produto`, `entrevista-com-usuario`, `gestao-de-backlog`
- Agentes (subagentes): `.claude/agents/` — `estrategista-de-produto`, `pesquisadora-de-ux`, `product-owner`
- Personas sintéticas: `personas/` — `marina`, `seu-jorge`, `lucas`
- Workflows: `workflows/` — `discovery-ate-backlog`
- Resultados: `outputs/<workflow>/<data>/`

Para executar um workflow: `/rodar-workflow <workflow> [briefing]`.
Este projeto é gerado pelo estúdio: para mudar skills, agentes, personas ou workflows, edite no estúdio e exporte de novo (o arquivo `squad.json` reimporta tudo).
