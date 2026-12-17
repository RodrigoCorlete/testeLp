# Workflow: Discovery até backlog

> Gerado pelo Squad IA. Execute com `/rodar-workflow discovery-ate-backlog [briefing]` ou `./rodar.sh discovery-ate-backlog "briefing"`.

Do problema de retenção a um backlog priorizado: enquadramento, entrevistas com personas sintéticas, síntese, oportunidades e backlog.

## Briefing padrão
Entender por que donos de pequenos negócios param de usar o Caixa Certo nas primeiras semanas e o que fazer para que continuem.

## Ordem de execução

Fases rodam em sequência. Etapas da mesma fase não dependem uma da outra e podem rodar em paralelo.

### Fase 1

#### Etapa 1 — Enquadrar o problema
- **Agente:** `estrategista-de-produto` (Estrategista de Produto)
- **Skills:** `.claude/skills/discovery-de-produto/SKILL.md`
- **Personas:** nenhuma
- **Entradas:** o briefing (`00-briefing.md`)
- **Saída:** `01-enquadramento.md`

**Tarefa:**

Aplique os passos 1 e 2 da skill de discovery ao briefing: enquadre o resultado, separe fatos de suposições e liste as 5 perguntas mais importantes que as entrevistas precisam responder. Inclua um roteiro de entrevista de no máximo 10 perguntas para a pesquisadora.

### Fase 2

#### Etapa 2 — Entrevistas sintéticas
- **Agente:** `pesquisadora-de-ux` (Pesquisadora de UX)
- **Skills:** `.claude/skills/entrevista-com-usuario/SKILL.md`
- **Personas:** `personas/marina.md`, `personas/seu-jorge.md`, `personas/lucas.md` — **uma execução por persona** (uma chamada do agente para cada persona, cada uma com seu arquivo de saída)
- **Entradas:** `01-enquadramento.md` (etapa 1)
- **Saídas:**
  - `02-entrevista--marina.md` — persona `personas/marina.md`
  - `02-entrevista--seu-jorge.md` — persona `personas/seu-jorge.md`
  - `02-entrevista--lucas.md` — persona `personas/lucas.md`

**Tarefa:**

Use o roteiro do arquivo de enquadramento para entrevistar a persona desta execução. Escreva a entrevista completa e depois o registro pedido pela skill (fatos x opiniões, dores, citações, surpresas).

### Fase 3

#### Etapa 3 — Síntese de insights
- **Agente:** `pesquisadora-de-ux` (Pesquisadora de UX)
- **Skills:** `.claude/skills/entrevista-com-usuario/SKILL.md`
- **Personas:** nenhuma
- **Entradas:** `02-entrevista--marina.md`, `02-entrevista--seu-jorge.md`, `02-entrevista--lucas.md` (etapa 2)
- **Saída:** `03-sintese.md`

**Tarefa:**

Faça a síntese de todas as entrevistas recebidas: padrões por afinidade (com quantas personas citaram cada um), contradições e oportunidades na voz do usuário. Liste o que precisa ser validado com usuários reais.

### Fase 4

#### Etapa 4 — Oportunidades e hipóteses
- **Agente:** `estrategista-de-produto` (Estrategista de Produto)
- **Skills:** `.claude/skills/discovery-de-produto/SKILL.md`
- **Personas:** nenhuma
- **Entradas:** `01-enquadramento.md` (etapa 1); `03-sintese.md` (etapa 3)
- **Saída:** `04-oportunidades.md`

**Tarefa:**

Aplique os passos 3 a 6 da skill de discovery a partir do enquadramento e da síntese. Escolha no máximo 2 oportunidades e escreva hipóteses com testes baratos.

### Fase 5

#### Etapa 5 — Backlog priorizado
- **Agente:** `product-owner` (Product Owner)
- **Skills:** `.claude/skills/gestao-de-backlog/SKILL.md`
- **Personas:** nenhuma
- **Entradas:** `04-oportunidades.md` (etapa 4)
- **Saída:** `05-backlog.md`

**Tarefa:**

Transforme as oportunidades e hipóteses escolhidas em backlog seguindo a skill. Inclua as histórias dos testes de hipótese nas primeiras posições.
