/* Transforma o "squad" montado no estúdio em um projeto do Claude Code:
   skills -> .claude/skills/<slug>/SKILL.md
   agentes -> .claude/agents/<slug>.md (subagentes)
   personas -> personas/<slug>.md
   workflows -> workflows/<slug>.md (+ .json)
   comando -> .claude/commands/rodar-workflow.md (o orquestrador)
   Funciona no navegador (window.SquadExporter) e no Node (require). */
(function (root) {
  'use strict';

  var COMMAND = 'rodar-workflow';
  var ALLOWED_TOOLS = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Task', 'Agent', 'Bash(mkdir:*)', 'Bash(date:*)', 'Bash(ls:*)'];

  // ---------- utilidades ----------

  function slugify(str, fallback) {
    var s = String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\.md$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/g, '');
    return s || fallback || 'item';
  }

  /** id -> slug único dentro de uma coleção (ordem da lista decide quem fica sem sufixo). */
  function slugMap(list, fallback) {
    var used = {};
    var map = {};
    (list || []).forEach(function (item) {
      var base = slugify(item.name, fallback);
      var slug = base;
      var i = 2;
      while (used[slug]) slug = base + '-' + i++;
      used[slug] = true;
      map[item.id] = slug;
    });
    return map;
  }

  function slugs(state) {
    return {
      skills: slugMap(state.skills, 'skill'),
      agents: slugMap(state.agents, 'agente'),
      personas: slugMap(state.personas, 'persona'),
      workflows: slugMap(state.workflows, 'workflow')
    };
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function lines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map(function (l) { return l.replace(/^\s*[-*•]\s*/, '').trim(); })
      .filter(Boolean);
  }

  function bullets(text, empty) {
    var ls = lines(text);
    if (!ls.length) return empty || '_(não definido)_';
    return ls.map(function (l) { return '- ' + l; }).join('\n');
  }

  function block(text, empty) {
    var t = String(text || '').trim();
    return t || (empty || '_(não definido)_');
  }

  function yamlStr(s) { return JSON.stringify(String(s || '').replace(/\s+/g, ' ').trim()); }

  function byId(list, id) {
    for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // ---------- planejamento do workflow ----------

  /**
   * Ordena as etapas pelas conexões (ordenação topológica por níveis).
   * Etapas de um mesmo nível formam uma fase e podem rodar em paralelo.
   */
  function planWorkflow(state, wf, sl) {
    sl = sl || slugs(state);
    var errors = [];
    var warnings = [];
    var nodes = (wf && wf.nodes) || [];
    var ids = {};
    nodes.forEach(function (n) { ids[n.id] = n; });
    var edges = ((wf && wf.edges) || []).filter(function (e) { return ids[e.from] && ids[e.to] && e.from !== e.to; });

    if (!nodes.length) errors.push('O workflow não tem etapas. Arraste um agente para o canvas.');

    var indeg = {};
    var preds = {};
    var succs = {};
    nodes.forEach(function (n) { indeg[n.id] = 0; preds[n.id] = []; succs[n.id] = []; });
    edges.forEach(function (e) {
      indeg[e.to]++;
      preds[e.to].push(e.from);
      succs[e.from].push(e.to);
    });

    var byPos = function (a, b) { return (a.y - b.y) || (a.x - b.x); };
    var phasesNodes = [];
    var frontier = nodes.filter(function (n) { return indeg[n.id] === 0; }).sort(byPos);
    var seen = 0;
    while (frontier.length) {
      phasesNodes.push(frontier);
      seen += frontier.length;
      var next = [];
      frontier.forEach(function (n) {
        succs[n.id].forEach(function (s) {
          indeg[s]--;
          if (indeg[s] === 0) next.push(ids[s]);
        });
      });
      frontier = next.sort(byPos);
    }
    if (seen < nodes.length) {
      errors.push('As conexões formam um ciclo. Um workflow precisa ir sempre para frente.');
    }

    var steps = [];
    var stepByNode = {};
    var num = 0;
    var phases = phasesNodes.map(function (group, phaseIdx) {
      return group.map(function (n) {
        num++;
        var agent = byId(state.agents, n.agentId);
        var skills = (n.skillIds || []).map(function (id) { return byId(state.skills, id); }).filter(Boolean);
        var personas = (n.personaIds || []).map(function (id) { return byId(state.personas, id); }).filter(Boolean);
        var title = (n.title || '').trim() || (agent ? agent.name : 'Etapa ' + num);
        var base = slugify(n.output || title, 'etapa');
        var perPersona = !!n.perPersona && personas.length > 0;
        var outputs = perPersona
          ? personas.map(function (p) { return { file: pad2(num) + '-' + base + '--' + sl.personas[p.id] + '.md', persona: p }; })
          : [{ file: pad2(num) + '-' + base + '.md', persona: null }];

        if (!n.agentId) errors.push('Etapa ' + num + ' ("' + title + '") está sem agente.');
        else if (!agent) errors.push('Etapa ' + num + ' ("' + title + '") usa um agente que foi excluído.');
        if (!String(n.task || '').trim()) warnings.push('Etapa ' + num + ' ("' + title + '") não tem tarefa descrita; o agente vai seguir só o título e as skills.');
        if (n.perPersona && !personas.length) warnings.push('Etapa ' + num + ' está marcada como "uma execução por persona", mas não tem personas.');
        if (nodes.length > 1 && !preds[n.id].length && !succs[n.id].length) warnings.push('Etapa ' + num + ' ("' + title + '") não está conectada; ela roda na primeira fase, sem entradas.');

        var step = {
          id: n.id,
          num: num,
          phase: phaseIdx + 1,
          title: title,
          task: String(n.task || '').trim(),
          agent: agent,
          agentSlug: agent ? sl.agents[agent.id] : null,
          skills: skills.map(function (s) { return { item: s, slug: sl.skills[s.id], path: '.claude/skills/' + sl.skills[s.id] + '/SKILL.md' }; }),
          personas: personas.map(function (p) { return { item: p, slug: sl.personas[p.id], path: 'personas/' + sl.personas[p.id] + '.md' }; }),
          perPersona: perPersona,
          outputs: outputs,
          predIds: preds[n.id].slice()
        };
        steps.push(step);
        stepByNode[n.id] = step;
        return step;
      });
    });

    steps.forEach(function (s) {
      s.inputs = s.predIds.map(function (id) { return stepByNode[id]; }).filter(Boolean)
        .sort(function (a, b) { return a.num - b.num; });
    });

    return { ok: errors.length === 0, errors: errors, warnings: warnings, phases: phases, steps: steps, slug: wf ? sl.workflows[wf.id] : null };
  }

  // ---------- geração dos arquivos ----------

  function contextFile(state) {
    var c = state.context || {};
    return [
      '# Contexto do produto' + (c.productName ? ': ' + c.productName : ''),
      '',
      '> Todo agente do squad lê este arquivo antes de começar uma etapa.',
      '',
      '## O que é o produto',
      block(c.description),
      '',
      '## Para quem é',
      block(c.audience),
      '',
      '## Momento e objetivos',
      block(c.goals),
      '',
      '## Métricas que importam',
      block(c.metrics),
      '',
      '## Restrições e premissas',
      block(c.constraints),
      '',
      '## Glossário e notas',
      block(c.notes),
      ''
    ].join('\n');
  }

  function skillFile(s, slug) {
    return [
      '---',
      'name: ' + slug,
      'description: ' + yamlStr(s.description || s.name),
      '---',
      '',
      '# ' + (s.name || slug),
      '',
      block(s.instructions, '_(Escreva o método desta skill no estúdio.)_'),
      ''
    ].join('\n');
  }

  function agentFile(a, slug) {
    var tools = ['Read', 'Write', 'Edit', 'Glob', 'Grep'];
    if (a.web) tools.push('WebSearch', 'WebFetch');
    var desc = (a.description || a.role || a.name) + ' Acionado pelo comando /' + COMMAND + ' nas etapas atribuídas a ' + a.name + '.';
    return [
      '---',
      'name: ' + slug,
      'description: ' + yamlStr(desc),
      'tools: ' + tools.join(', '),
      'model: ' + (a.model || 'inherit'),
      '---',
      '',
      '# ' + a.name,
      '',
      '**Papel no time:** ' + block(a.role, 'especialista de produto'),
      '',
      '## Como você trabalha',
      block(a.instructions, 'Siga a tarefa recebida com rigor e objetividade.'),
      '',
      '## Regras do squad (valem para toda etapa)',
      '- Antes de começar, leia `contexto/produto.md`.',
      '- Leia por completo cada skill indicada na tarefa e aplique o método dela; cite no resultado quais passos da skill você seguiu.',
      '- Leia os arquivos de entrada indicados (resultados de etapas anteriores) e construa em cima deles, sem repetir o que já foi feito.',
      '- Personas são usuários **sintéticos**: dê voz a elas respeitando perfil, objetivos, dores e jeito de falar descritos no arquivo, e sinalize no resultado que as falas são simuladas. Nunca as apresente como pesquisa real.',
      '- Quando faltar informação, registre a premissa que você adotou em vez de travar.',
      '- Escreva em português, em Markdown, e salve o resultado **exatamente** no caminho de saída indicado. Não altere outros arquivos.',
      '- Ao terminar, responda com até 5 linhas: o caminho do arquivo salvo e as principais conclusões.',
      ''
    ].join('\n');
  }

  function personaFile(p) {
    return [
      '# ' + p.name + ' — persona sintética',
      '',
      p.quote ? '> "' + String(p.quote).replace(/^["“]|["”]$/g, '') + '"\n' : '',
      '## Perfil',
      block(p.profile),
      '',
      '## Objetivos',
      bullets(p.goals),
      '',
      '## Dores',
      bullets(p.pains),
      '',
      '## Comportamentos e contexto de uso',
      block(p.behaviors),
      '',
      '## Jeito de falar',
      block(p.voice),
      '',
      '## Como interpretar esta persona',
      '- Fale em primeira pessoa, com o vocabulário e o tom descritos acima.',
      '- Responda a partir das experiências e dores do perfil; não conheça o produto além do que um usuário assim conheceria.',
      '- Se algo estiver fora do que esta persona saberia, diga que não sabe ou responda com dúvida, como uma pessoa real faria.',
      '- Estas falas são simuladas: servem para gerar hipóteses, não para validá-las.',
      ''
    ].filter(function (l, i, arr) { return !(l === '' && arr[i - 1] === ''); }).join('\n');
  }

  function workflowFile(state, wf, plan, sl) {
    var out = [];
    out.push('# Workflow: ' + wf.name);
    out.push('');
    out.push('> Gerado pelo Squad IA. Execute com `/' + COMMAND + ' ' + plan.slug + ' [briefing]` ou `./rodar.sh ' + plan.slug + ' "briefing"`.');
    out.push('');
    if (wf.description) { out.push(wf.description.trim()); out.push(''); }
    out.push('## Briefing padrão');
    out.push(block(wf.briefing, '_(Nenhum. Use o briefing passado no comando ou, se não houver, o contexto do produto.)_'));
    out.push('');
    out.push('## Ordem de execução');
    out.push('');
    out.push('Fases rodam em sequência. Etapas da mesma fase não dependem uma da outra e podem rodar em paralelo.');
    plan.phases.forEach(function (phase, i) {
      out.push('');
      out.push('### Fase ' + (i + 1));
      phase.forEach(function (s) {
        out.push('');
        out.push('#### Etapa ' + s.num + ' — ' + s.title);
        out.push('- **Agente:** `' + (s.agentSlug || '???') + '`' + (s.agent ? ' (' + s.agent.name + ')' : ''));
        out.push('- **Skills:** ' + (s.skills.length ? s.skills.map(function (k) { return '`' + k.path + '`'; }).join(', ') : 'nenhuma'));
        out.push('- **Personas:** ' + (s.personas.length ? s.personas.map(function (p) { return '`' + p.path + '`'; }).join(', ') : 'nenhuma') +
          (s.perPersona ? ' — **uma execução por persona** (uma chamada do agente para cada persona, cada uma com seu arquivo de saída)' : ''));
        out.push('- **Entradas:** ' + (s.inputs.length
          ? s.inputs.map(function (inp) { return inp.outputs.map(function (o) { return '`' + o.file + '`'; }).join(', ') + ' (etapa ' + inp.num + ')'; }).join('; ')
          : 'o briefing (`00-briefing.md`)'));
        if (s.perPersona) {
          out.push('- **Saídas:**');
          s.outputs.forEach(function (o) { out.push('  - `' + o.file + '` — persona `' + 'personas/' + sl.personas[o.persona.id] + '.md`'); });
        } else {
          out.push('- **Saída:** `' + s.outputs[0].file + '`');
        }
        out.push('');
        out.push('**Tarefa:**');
        out.push('');
        out.push(block(s.task, 'Execute a etapa "' + s.title + '" aplicando as skills indicadas.'));
      });
    });
    out.push('');
    return out.join('\n');
  }

  function workflowJson(wf, plan, sl) {
    return JSON.stringify({
      workflow: plan.slug,
      name: wf.name,
      description: wf.description || '',
      briefing: wf.briefing || '',
      phases: plan.phases.map(function (phase, i) {
        return {
          phase: i + 1,
          steps: phase.map(function (s) {
            return {
              step: s.num,
              title: s.title,
              agent: s.agentSlug,
              skills: s.skills.map(function (k) { return k.path; }),
              personas: s.personas.map(function (p) { return p.path; }),
              perPersona: s.perPersona,
              inputs: s.inputs.reduce(function (acc, inp) { return acc.concat(inp.outputs.map(function (o) { return o.file; })); }, []),
              outputs: s.outputs.map(function (o) { return o.persona ? { file: o.file, persona: 'personas/' + sl.personas[o.persona.id] + '.md' } : { file: o.file }; }),
              task: s.task
            };
          })
        };
      })
    }, null, 2) + '\n';
  }

  function commandFile() {
    return [
      '---',
      'description: Executa um workflow do Squad IA (etapas, agentes, skills e personas) e grava os resultados em outputs/',
      'argument-hint: <workflow> [briefing]',
      'allowed-tools: ' + ALLOWED_TOOLS.join(', '),
      '---',
      '',
      '# Orquestrador do Squad IA',
      '',
      'Você é o orquestrador. Execute o workflow pedido, etapa por etapa, delegando cada etapa ao subagente definido nela. Você coordena: quem produz o conteúdo de cada etapa é o subagente.',
      '',
      'Argumentos recebidos: `$ARGUMENTS`',
      '',
      '## 1. Preparar',
      '',
      '1. A primeira palavra dos argumentos é o identificador do workflow; o restante, se houver, é o briefing desta execução.',
      '   - Sem identificador: liste os arquivos `workflows/*.md` com o título de cada um, explique como chamar e pare.',
      '   - Se `workflows/<id>.md` não existir: diga quais existem e pare.',
      '2. Leia `workflows/<id>.md` inteiro. Ele define as fases e, para cada etapa: agente, skills, personas, entradas, saída e tarefa.',
      '3. Leia `contexto/produto.md`.',
      '4. Rode `date +%Y-%m-%d_%H%M` e crie a pasta `outputs/<id>/<data>/` com `mkdir -p`. Daqui em diante ela é a PASTA.',
      '5. Grave `PASTA/00-briefing.md` com: o briefing desta execução (ou o briefing padrão do workflow, se nenhum foi passado), data e hora, e a lista de etapas planejadas.',
      '',
      '## 2. Executar as fases',
      '',
      'Para cada fase, na ordem do arquivo:',
      '',
      '- Dispare **na mesma resposta** uma chamada da ferramenta de subagentes (Task/Agent) para cada etapa da fase, para que rodem em paralelo. Etapa marcada como "uma execução por persona" vira uma chamada por persona, cada uma com o seu arquivo de saída.',
      '- Use como `subagent_type` o nome do agente da etapa (o valor entre crases em **Agente**).',
      '- Monte o prompt de cada chamada com o modelo abaixo, preenchendo os caminhos completos (sempre dentro da PASTA para entradas e saídas).',
      '- Espere todas as chamadas da fase terminarem antes de começar a próxima.',
      '- Confira que cada arquivo de saída existe e não está vazio. Se faltar, chame o mesmo agente mais uma vez pedindo só a gravação. Se falhar de novo, registre a falha e siga; as etapas que dependiam dela recebem esse aviso no prompt.',
      '',
      'Modelo de prompt para cada etapa:',
      '',
      '```',
      'Você está executando a etapa <N> — "<título>" do workflow "<nome do workflow>".',
      '',
      'Briefing desta execução: <briefing>',
      'Contexto do produto: contexto/produto.md',
      '',
      'Skills que você deve ler por completo e seguir: <caminhos das skills, ou "nenhuma">',
      'Personas sintéticas desta etapa: <caminhos das personas, ou "nenhuma">',
      '<se for uma execução por persona: "Nesta execução, trabalhe apenas com a persona <caminho>.">',
      'Arquivos de entrada (resultados de etapas anteriores): <caminhos dentro da PASTA, ou "nenhum; use o briefing">',
      '',
      'Tarefa:',
      '<texto da tarefa, copiado na íntegra>',
      '',
      'Salve o resultado em: <PASTA>/<arquivo de saída>',
      'Ao terminar, responda só com o caminho salvo e as principais conclusões, em até 5 linhas.',
      '```',
      '',
      '## 3. Fechar',
      '',
      'Grave `PASTA/RESUMO.md` com:',
      '- nome do workflow, briefing, data e hora;',
      '- tabela das etapas: número, título, agente, arquivo(s) gerado(s) e status (ok ou falhou);',
      '- as principais conclusões de cada etapa (a partir das respostas dos subagentes);',
      '- próximos passos sugeridos e o lembrete de que falas de personas são simuladas.',
      '',
      'Responda ao usuário com o caminho da PASTA, a lista de arquivos gerados e as 3 a 5 conclusões mais importantes.',
      '',
      '## Regras',
      '',
      '- Não pule, junte, reordene nem invente etapas: siga o arquivo do workflow.',
      '- Não escreva o conteúdo das etapas você mesmo; se um subagente não estiver disponível, avise e pare antes de começar.',
      '- Só grave arquivos dentro de `outputs/`.',
      ''
    ].join('\n');
  }

  function settingsFile() {
    return JSON.stringify({
      permissions: {
        allow: [
          'Read', 'Glob', 'Grep', 'Task', 'Agent',
          'Edit(./outputs/**)', 'Write(./outputs/**)',
          'Bash(mkdir:*)', 'Bash(date:*)', 'Bash(ls:*)'
        ]
      }
    }, null, 2) + '\n';
  }

  function runSh() {
    return [
      '#!/usr/bin/env bash',
      '# Executa um workflow do Squad IA com um único comando.',
      '# Uso: ./rodar.sh <workflow> ["briefing opcional"]',
      'set -euo pipefail',
      'cd "$(dirname "$0")"',
      '',
      'if [ $# -lt 1 ]; then',
      '  echo "Uso: ./rodar.sh <workflow> [\\"briefing\\"]"',
      '  echo "Workflows disponíveis:"',
      '  for f in workflows/*.md; do echo "  - $(basename "$f" .md)"; done',
      '  exit 1',
      'fi',
      '',
      'if [ ! -f "workflows/$1.md" ]; then',
      '  echo "Workflow \\"$1\\" não encontrado em workflows/."',
      '  exit 1',
      'fi',
      '',
      'claude -p "/' + COMMAND + ' $*" \\',
      '  --permission-mode acceptEdits \\',
      '  --allowedTools ' + ALLOWED_TOOLS.map(function (t) { return '"' + t + '"'; }).join(' '),
      ''
    ].join('\n');
  }

  function runPs1() {
    return [
      '# Executa um workflow do Squad IA com um único comando (Windows/PowerShell).',
      '# Uso: .\\rodar.ps1 <workflow> ["briefing opcional"]',
      'param(',
      '  [Parameter(Mandatory = $true)][string]$Workflow,',
      '  [string]$Briefing = ""',
      ')',
      'Set-Location $PSScriptRoot',
      'if (-not (Test-Path "workflows/$Workflow.md")) { Write-Error "Workflow $Workflow nao encontrado em workflows/"; exit 1 }',
      'claude -p "/' + COMMAND + ' $Workflow $Briefing" --permission-mode acceptEdits --allowedTools ' +
        ALLOWED_TOOLS.map(function (t) { return '"' + t + '"'; }).join(' '),
      ''
    ].join('\n');
  }

  function claudeMd(state, sl) {
    var c = state.context || {};
    return [
      '# Squad IA' + (c.productName ? ' — ' + c.productName : ''),
      '',
      'Este projeto é o time de IA de produto montado no Squad IA. O contexto do produto está em `contexto/produto.md`.',
      '',
      '- Skills (métodos): `.claude/skills/` — ' + (state.skills || []).map(function (s) { return '`' + sl.skills[s.id] + '`'; }).join(', '),
      '- Agentes (subagentes): `.claude/agents/` — ' + (state.agents || []).map(function (a) { return '`' + sl.agents[a.id] + '`'; }).join(', '),
      '- Personas sintéticas: `personas/` — ' + (state.personas || []).map(function (p) { return '`' + sl.personas[p.id] + '`'; }).join(', '),
      '- Workflows: `workflows/` — ' + (state.workflows || []).map(function (w) { return '`' + sl.workflows[w.id] + '`'; }).join(', '),
      '- Resultados: `outputs/<workflow>/<data>/`',
      '',
      'Para executar um workflow: `/' + COMMAND + ' <workflow> [briefing]`.',
      'Este projeto é gerado pelo estúdio: para mudar skills, agentes, personas ou workflows, edite no estúdio e exporte de novo (o arquivo `squad.json` reimporta tudo).',
      ''
    ].join('\n');
  }

  function readme(state, sl) {
    var wfs = (state.workflows || []).map(function (w) {
      return '| `' + sl.workflows[w.id] + '` | ' + w.name + ' | `./rodar.sh ' + sl.workflows[w.id] + ' "seu briefing"` |';
    });
    return [
      '# Squad IA — projeto exportado',
      '',
      'Time de IA de produto pronto para o [Claude Code](https://code.claude.com).',
      '',
      '## Executar',
      '',
      'Pré-requisito: Claude Code instalado (`claude` no terminal) e logado.',
      '',
      '```bash',
      'cd esta-pasta',
      'chmod +x rodar.sh   # só na primeira vez',
      './rodar.sh <workflow> "briefing opcional"',
      '```',
      '',
      'Ou, dentro de uma sessão interativa do Claude Code aberta nesta pasta:',
      '',
      '```',
      '/' + COMMAND + ' <workflow> briefing opcional',
      '```',
      '',
      'No Windows: `.\\rodar.ps1 <workflow> "briefing opcional"`.',
      '',
      '| Workflow | Nome | Comando |',
      '|---|---|---|'
    ].concat(wfs, [
      '',
      'Os resultados ficam em `outputs/<workflow>/<data>/`: um arquivo por etapa, `00-briefing.md` e `RESUMO.md`.',
      '',
      '## Estrutura',
      '',
      '```',
      'CLAUDE.md                        visão geral do squad',
      'contexto/produto.md              contexto que todo agente lê',
      '.claude/skills/<skill>/SKILL.md  métodos (também usáveis no dia a dia)',
      '.claude/agents/<agente>.md       especialistas (subagentes)',
      '.claude/commands/' + COMMAND + '.md  orquestrador',
      'personas/<persona>.md            usuários sintéticos',
      'workflows/<workflow>.md|.json    etapas e ordem',
      'squad.json                       reimporte no estúdio para editar',
      '```',
      '',
      '## Como funciona',
      '',
      '1. O comando lê `workflows/<workflow>.md`, que lista as fases e etapas na ordem das conexões do canvas.',
      '2. Cada etapa vira uma chamada ao subagente definido, com as skills, as personas e os resultados das etapas anteriores.',
      '3. Etapas da mesma fase rodam em paralelo; fases rodam em sequência.',
      '4. No fim, o orquestrador escreve `RESUMO.md`.',
      ''
    ]).join('\n');
  }

  /** Gera todos os arquivos do projeto. */
  function buildFiles(state) {
    var sl = slugs(state);
    var files = [];
    var add = function (path, content, executable) { files.push({ path: path, content: content, executable: !!executable }); };

    add('README.md', readme(state, sl));
    add('CLAUDE.md', claudeMd(state, sl));
    add('contexto/produto.md', contextFile(state));
    add('.claude/settings.json', settingsFile());
    add('.claude/commands/' + COMMAND + '.md', commandFile());
    (state.skills || []).forEach(function (s) { add('.claude/skills/' + sl.skills[s.id] + '/SKILL.md', skillFile(s, sl.skills[s.id])); });
    (state.agents || []).forEach(function (a) { add('.claude/agents/' + sl.agents[a.id] + '.md', agentFile(a, sl.agents[a.id])); });
    (state.personas || []).forEach(function (p) { add('personas/' + sl.personas[p.id] + '.md', personaFile(p)); });
    (state.workflows || []).forEach(function (wf) {
      var plan = planWorkflow(state, wf, sl);
      add('workflows/' + plan.slug + '.md', workflowFile(state, wf, plan, sl));
      add('workflows/' + plan.slug + '.json', workflowJson(wf, plan, sl));
    });
    add('rodar.sh', runSh(), true);
    add('rodar.ps1', runPs1());
    add('outputs/.gitkeep', '');
    add('squad.json', JSON.stringify(state, null, 2) + '\n');
    return files;
  }

  /** Problemas que impedem ou prejudicam a execução, para mostrar antes de exportar. */
  function validate(state) {
    var sl = slugs(state);
    var errors = [];
    var warnings = [];
    if (!(state.workflows || []).length) warnings.push('Nenhum workflow criado ainda.');
    (state.workflows || []).forEach(function (wf) {
      var plan = planWorkflow(state, wf, sl);
      plan.errors.forEach(function (e) { errors.push(wf.name + ': ' + e); });
      plan.warnings.forEach(function (w) { warnings.push(wf.name + ': ' + w); });
    });
    (state.skills || []).forEach(function (s) { if (!String(s.instructions || '').trim()) warnings.push('Skill "' + s.name + '" está sem instruções.'); });
    (state.agents || []).forEach(function (a) { if (!String(a.instructions || '').trim() && !String(a.role || '').trim()) warnings.push('Agente "' + a.name + '" está sem papel nem instruções.'); });
    return { errors: errors, warnings: warnings };
  }

  var api = {
    COMMAND: COMMAND,
    slugify: slugify,
    slugs: slugs,
    planWorkflow: planWorkflow,
    buildFiles: buildFiles,
    validate: validate
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SquadExporter = api;
})(this);
