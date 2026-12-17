/* Estúdio Squad IA: telas de contexto, skills, agentes, personas, workflows e exportação. */
(function () {
  'use strict';

  var Store = window.SquadStore;
  var Exporter = window.SquadExporter;
  var COLORS = ['#6d5dfc', '#4f46e5', '#2563eb', '#0ea5a4', '#16a34a', '#ca8a04', '#f97316', '#dc2626', '#db2777', '#a16207', '#475569'];

  var ui = {
    view: 'workflows',
    current: { skills: null, agents: null, personas: null },
    wfId: null,
    sel: null,
    file: 'README.md'
  };
  var canvas = null;

  // ---------- utilidades ----------

  function $(sel, rootEl) { return (rootEl || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
      .then(function () { toast('Copiado: ' + text); })
      .catch(function () { window.prompt('Copie o comando:', text); });
  }
  function download(name, data, type) {
    var blob = new Blob([data], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function field(label, name, value, opts) {
    opts = opts || {};
    var input = opts.textarea
      ? '<textarea class="textarea' + (opts.code ? ' code' : '') + '" data-field="' + name + '" rows="' + (opts.rows || 4) + '" placeholder="' + esc(opts.placeholder || '') + '">' + esc(value) + '</textarea>'
      : '<input class="input" data-field="' + name + '" value="' + esc(value) + '" placeholder="' + esc(opts.placeholder || '') + '">';
    return '<label class="field"><span>' + label + '</span>' + input + (opts.hint ? '<small>' + opts.hint + '</small>' : '') + '</label>';
  }
  function swatches(current) {
    return '<div class="swatches">' + COLORS.map(function (c) {
      return '<button type="button" class="swatch" style="background:' + c + '" data-color="' + c + '" aria-label="Cor ' + c + '" aria-pressed="' + (c === current) + '"></button>';
    }).join('') + '</div>';
  }

  // ---------- definição das bibliotecas ----------

  var KINDS = {
    skills: {
      title: 'Skills',
      singular: 'skill',
      icon: '◆',
      cls: 'skill',
      intro: 'Métodos que você domina, escritos como instruções. Viram arquivos SKILL.md que os agentes seguem (e que você também pode usar direto no Claude Code).',
      create: function () { return { id: Store.uid('sk'), name: 'Nova skill', description: '', instructions: '## Quando usar\n\n## Passos\n1. \n\n## Entregável\n' }; },
      avatar: function () { return '<span class="kind-icon kind-skill">◆</span>'; },
      sub: function (it) { return it.description; },
      editor: function (it) {
        return '<div class="card">' +
          field('Quando usar (descrição curta)', 'description', it.description, { textarea: true, rows: 2, placeholder: 'Ex.: Método para priorizar o backlog com RICE e fatiamento vertical.', hint: 'O Claude usa esta frase para saber quando a skill se aplica.' }) +
          '</div><div class="card"><div class="card-head"><h3>Método (instruções em Markdown)</h3>' +
          '<label class="btn sm">Importar .md<input type="file" accept=".md,.markdown,.txt" data-import-skill hidden></label></div>' +
          field('', 'instructions', it.instructions, { textarea: true, code: true, rows: 18, hint: 'Escreva como você ensinaria alguém: passos, formato do entregável, armadilhas. Quanto mais concreto, melhor o resultado.' }) +
          '</div>';
      }
    },
    agents: {
      title: 'Agentes',
      singular: 'agente',
      icon: '◎',
      cls: 'agent',
      intro: 'Especialistas com papéis definidos no seu contexto de produto. Cada um vira um subagente do Claude Code e executa as etapas atribuídas a ele.',
      create: function () { return { id: Store.uid('ag'), name: 'Novo agente', color: COLORS[Math.floor(Math.random() * COLORS.length)], role: '', description: '', instructions: '', model: 'inherit', web: false }; },
      avatar: function (it) { return '<span class="avatar" style="--c:' + esc(it.color) + '">' + esc(initials(it.name)) + '</span>'; },
      sub: function (it) { return it.role || it.description; },
      editor: function (it) {
        return '<div class="card">' +
          field('Papel no time', 'role', it.role, { placeholder: 'Ex.: Dono do "porquê": conecta problema do usuário ao resultado de negócio.' }) +
          field('Especialidade (descrição curta)', 'description', it.description, { placeholder: 'Ex.: Escreve histórias, critérios de aceite e prioriza o backlog.' }) +
          '<label class="field"><span>Cor</span></label>' + swatches(it.color) +
          '</div><div class="card">' +
          field('Como este agente trabalha', 'instructions', it.instructions, { textarea: true, rows: 9, placeholder: 'Tom, nível de detalhe, formato preferido, o que nunca fazer...', hint: 'As regras comuns do squad (ler contexto, seguir skills, salvar o arquivo) são adicionadas automaticamente.' }) +
          '</div><div class="card"><h3>Execução</h3><div class="row">' +
          '<label class="field"><span>Modelo</span><select class="select" data-field="model">' +
          [['inherit', 'Mesmo da sessão (recomendado)'], ['opus', 'Opus — raciocínio mais profundo'], ['sonnet', 'Sonnet — equilíbrio'], ['haiku', 'Haiku — rápido e barato']].map(function (o) {
            return '<option value="' + o[0] + '"' + (it.model === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') + '</select></label>' +
          '<label class="check" style="align-self:end;padding-bottom:8px"><input type="checkbox" data-field="web"' + (it.web ? ' checked' : '') + '> Pode pesquisar na web</label>' +
          '</div></div>';
      }
    },
    personas: {
      title: 'Personas',
      singular: 'persona',
      icon: '●',
      cls: 'persona',
      intro: 'Usuários simulados, com perfil, objetivos, dores e jeito de falar. Os agentes dão voz a eles em entrevistas e testes, sempre sinalizando que são sintéticos.',
      create: function () { return { id: Store.uid('pe'), name: 'Nova persona', color: '#db2777', quote: '', profile: '', goals: '', pains: '', behaviors: '', voice: '' }; },
      avatar: function (it) { return '<span class="avatar" style="--c:' + esc(it.color || '#db2777') + '">' + esc(initials(it.name)) + '</span>'; },
      sub: function (it) { return it.quote ? '"' + it.quote + '"' : it.profile; },
      editor: function (it) {
        return '<div class="card">' +
          field('Frase que resume', 'quote', it.quote, { placeholder: 'Ex.: Eu vendo bem, mas no fim do mês o dinheiro some.' }) +
          field('Perfil', 'profile', it.profile, { textarea: true, rows: 3, placeholder: 'Idade, ocupação, contexto, familiaridade com tecnologia...' }) +
          '<label class="field"><span>Cor</span></label>' + swatches(it.color) +
          '</div><div class="card"><div class="row">' +
          field('Objetivos', 'goals', it.goals, { textarea: true, rows: 5, hint: 'Um por linha.' }) +
          field('Dores', 'pains', it.pains, { textarea: true, rows: 5, hint: 'Uma por linha.' }) +
          '</div>' +
          field('Comportamentos e contexto de uso', 'behaviors', it.behaviors, { textarea: true, rows: 3 }) +
          field('Jeito de falar', 'voice', it.voice, { textarea: true, rows: 3, placeholder: 'Vocabulário, ritmo, expressões, atitude em entrevistas...' }) +
          '</div>';
      }
    }
  };

  // ---------- abas ----------

  function renderTabs() {
    var s = Store.state;
    var tabs = [
      ['contexto', 'Contexto', null, '#475569'],
      ['skills', 'Skills', s.skills.length, 'var(--skill)'],
      ['agents', 'Agentes', s.agents.length, 'var(--agent)'],
      ['personas', 'Personas', s.personas.length, 'var(--persona)'],
      ['workflows', 'Workflows', s.workflows.length, 'var(--brand)'],
      ['exportar', 'Exportar e executar', null, 'var(--ok)']
    ];
    $('#tabs').innerHTML = tabs.map(function (t) {
      return '<button class="tab" role="tab" data-view="' + t[0] + '" aria-selected="' + (ui.view === t[0]) + '">' +
        '<span class="dot" style="background:' + t[3] + '"></span>' + t[1] + (t[2] != null ? ' <span class="count">' + t[2] + '</span>' : '') + '</button>';
    }).join('');
  }

  function show(view) {
    ui.view = view;
    try { localStorage.setItem('squad-ia:view', view); } catch (e) { /* ok */ }
    renderTabs();
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.dataset.view !== (KINDS[view] ? 'library' : view); });
    if (KINDS[view]) renderLibrary(view);
    if (view === 'contexto') renderContext();
    if (view === 'workflows') renderWorkflows();
    if (view === 'exportar') renderExport();
  }

  // ---------- contexto ----------

  function renderContext() {
    var c = Store.state.context;
    $('#view-contexto').innerHTML = '<div class="editor"><div class="editor-inner" data-scope="context">' +
      '<div class="editor-head"><span class="kind-icon" style="background:#eef1f6;color:#475569">▣</span><div class="grow">' +
      '<span class="eyebrow" style="color:#475569">Contexto do produto</span>' +
      '<input class="input title" data-field="productName" value="' + esc(c.productName) + '" placeholder="Nome do produto">' +
      '<p class="hint">Todo agente lê este contexto antes de cada etapa. Quanto mais específico, menos genérico o resultado.</p></div></div>' +
      '<div class="card">' +
      field('O que é o produto', 'description', c.description, { textarea: true, rows: 3 }) +
      field('Para quem é', 'audience', c.audience, { textarea: true, rows: 3 }) +
      field('Momento e objetivos', 'goals', c.goals, { textarea: true, rows: 3, placeholder: 'Fase do produto, meta do trimestre, problema atual...' }) +
      '</div><div class="card"><div class="row">' +
      field('Métricas que importam', 'metrics', c.metrics, { textarea: true, rows: 4 }) +
      field('Restrições e premissas', 'constraints', c.constraints, { textarea: true, rows: 4, placeholder: 'Time, prazos, tecnologia, orçamento...' }) +
      '</div>' + field('Glossário e notas', 'notes', c.notes, { textarea: true, rows: 3 }) + '</div>' +
      '</div></div>';
  }

  // ---------- bibliotecas ----------

  function renderLibrary(kind) {
    var K = KINDS[kind];
    var items = Store.state[kind];
    if (!byId(items, ui.current[kind])) ui.current[kind] = items[0] ? items[0].id : null;
    $('#view-library').innerHTML =
      '<aside class="lib-side"><div class="lib-side-head"><h2><span class="kind-icon kind-' + K.cls + '" style="width:24px;height:24px;font-size:12px">' + K.icon + '</span>' + K.title + '</h2>' +
      '<p>' + K.intro + '</p><div class="lib-side-actions"><button class="btn primary" data-act="new">' + (kind === 'agents' ? '+ Novo agente' : '+ Nova ' + K.singular) + '</button></div></div>' +
      '<div class="list" id="lib-list" role="list"></div></aside>' +
      '<section class="editor" id="lib-editor"></section>';
    renderLibList(kind);
    renderLibEditor(kind);
  }

  function renderLibList(kind) {
    var K = KINDS[kind];
    var items = Store.state[kind];
    var list = $('#lib-list');
    if (!list) return;
    list.innerHTML = items.length ? items.map(function (it) {
      return '<button class="list-item" role="listitem" data-id="' + esc(it.id) + '" aria-current="' + (it.id === ui.current[kind]) + '">' +
        K.avatar(it) + '<span class="li-main"><strong>' + esc(it.name) + '</strong><small>' + esc(K.sub(it) || '—') + '</small></span></button>';
    }).join('') : '<div class="list-empty">Nada aqui ainda.<br>Crie ' + (kind === 'agents' ? 'o primeiro agente' : 'a primeira ' + K.singular) + '.</div>';
  }

  function renderLibEditor(kind) {
    var K = KINDS[kind];
    var it = byId(Store.state[kind], ui.current[kind]);
    var ed = $('#lib-editor');
    if (!it) {
      ed.innerHTML = '<div class="empty-state"><div class="big">' + K.icon + '</div><p>' + K.intro + '</p><button class="btn primary" data-act="new">Criar ' + (kind === 'agents' ? 'agente' : K.singular) + '</button></div>';
      return;
    }
    var used = Store.usage(kind, it.id);
    ed.innerHTML = '<div class="editor-inner" data-scope="' + kind + '">' +
      '<div class="editor-head"><div id="ed-avatar" style="transform:scale(1.3);transform-origin:left top;margin:0 10px 10px 0">' + K.avatar(it) + '</div>' +
      '<div class="grow"><span class="eyebrow" style="color:var(--' + K.cls + ')">' + (kind === 'agents' ? 'Agente' : kind === 'skills' ? 'Skill' : 'Persona sintética') + '</span>' +
      '<input class="input title" data-field="name" value="' + esc(it.name) + '" aria-label="Nome">' +
      '<div class="usage">' + (used.length ? 'Usado em: ' + used.map(function (w) { return '<span class="pill">' + esc(w.name) + '</span>'; }).join('') : 'Ainda não usado em nenhum workflow.') +
      ' · arquivo: <code>' + esc(filePathFor(kind, it)) + '</code></div></div>' +
      '<button class="btn ghost sm" data-act="dup" title="Duplicar">Duplicar</button><button class="btn danger sm" data-act="del">Excluir</button></div>' +
      K.editor(it) + '</div>';
  }

  function filePathFor(kind, it) {
    var sl = Exporter.slugs(Store.state);
    if (kind === 'skills') return '.claude/skills/' + sl.skills[it.id] + '/SKILL.md';
    if (kind === 'agents') return '.claude/agents/' + sl.agents[it.id] + '.md';
    return 'personas/' + sl.personas[it.id] + '.md';
  }

  function parseSkillMd(text) {
    var out = { instructions: text };
    var m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    if (m) {
      out.instructions = m[2].trim();
      var name = m[1].match(/^name:\s*(.+)$/m);
      var desc = m[1].match(/^description:\s*(.+)$/m);
      if (name) out.name = name[1].trim().replace(/^["']|["']$/g, '').replace(/-/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); });
      if (desc) out.description = desc[1].trim().replace(/^["']|["']$/g, '');
    }
    var h1 = out.instructions.match(/^#\s+(.+)\n+/);
    if (h1) { out.name = h1[1].trim(); out.instructions = out.instructions.slice(h1[0].length).trim(); }
    return out;
  }

  function bindLibrary() {
    var view = $('#view-library');
    view.addEventListener('click', function (ev) {
      var kind = ui.view;
      if (!KINDS[kind]) return;
      var li = ev.target.closest('.list-item');
      if (li) { ui.current[kind] = li.dataset.id; renderLibList(kind); renderLibEditor(kind); return; }
      var act = ev.target.closest('[data-act]');
      var it = byId(Store.state[kind], ui.current[kind]);
      if (act && act.dataset.act === 'new') {
        var n = KINDS[kind].create();
        Store.state[kind].push(n);
        ui.current[kind] = n.id;
        Store.changed(kind);
        renderLibrary(kind);
        var title = $('#lib-editor .input.title');
        if (title) { title.focus(); title.select(); }
      } else if (act && act.dataset.act === 'dup' && it) {
        var copyIt = JSON.parse(JSON.stringify(it));
        copyIt.id = Store.uid(kind.slice(0, 2));
        copyIt.name = it.name + ' (cópia)';
        Store.state[kind].splice(Store.state[kind].indexOf(it) + 1, 0, copyIt);
        ui.current[kind] = copyIt.id;
        Store.changed(kind);
        renderLibrary(kind);
      } else if (act && act.dataset.act === 'del' && it) {
        var used = Store.usage(kind, it.id);
        var msg = 'Excluir "' + it.name + '"?' + (used.length ? '\n\nEle é usado em: ' + used.map(function (w) { return w.name; }).join(', ') + '. As etapas vão ficar sem ele.' : '');
        if (!window.confirm(msg)) return;
        Store.remove(kind, it.id);
        ui.current[kind] = null;
        renderLibrary(kind);
        toast('Excluído.');
      }
      var sw = ev.target.closest('.swatch');
      if (sw && it) {
        it.color = sw.dataset.color;
        Store.changed(kind);
        renderLibList(kind);
        renderLibEditor(kind);
      }
    });
    view.addEventListener('input', function (ev) {
      var kind = ui.view;
      var f = ev.target.dataset.field;
      var it = byId(Store.state[kind] || [], ui.current[kind]);
      if (!f || !it) return;
      it[f] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
      Store.changed(kind);
      renderLibList(kind);
      if (f === 'name') {
        var av = $('#ed-avatar .avatar');
        if (av) av.textContent = initials(it.name);
      }
    });
    view.addEventListener('change', function (ev) {
      if (ev.target.matches('[data-import-skill]')) {
        var file = ev.target.files[0];
        var skill = byId(Store.state.skills, ui.current.skills);
        if (!file || !skill) return;
        file.text().then(function (text) {
          var parsed = parseSkillMd(text);
          Object.keys(parsed).forEach(function (k) { if (parsed[k]) skill[k] = parsed[k]; });
          Store.changed('skills');
          renderLibrary('skills');
          toast('Skill importada de ' + file.name);
        });
      }
    });
  }

  // ---------- workflows ----------

  function currentWf() {
    var wfs = Store.state.workflows;
    var wf = byId(wfs, ui.wfId);
    if (!wf && wfs.length) { wf = wfs[0]; ui.wfId = wf.id; }
    return wf || null;
  }

  function newWorkflow(name) {
    var wf = { id: Store.uid('wf'), name: name || 'Novo workflow', description: '', briefing: '', nodes: [], edges: [] };
    Store.state.workflows.push(wf);
    ui.wfId = wf.id;
    ui.sel = null;
    Store.changed('workflows');
    return wf;
  }

  function renderWorkflows() {
    var wf = currentWf();
    var s = Store.state;
    var root = $('#view-workflows');
    if (!root.dataset.built) {
      root.innerHTML =
        '<aside class="wf-side"><div class="wf-pick">' +
        '<label class="field"><span>Workflow</span><select class="select" id="wf-select"></select></label>' +
        '<div class="wf-pick-actions"><button class="btn sm" data-wf="new">+ Novo</button><button class="btn sm" data-wf="dup">Duplicar</button><button class="btn sm danger" data-wf="del">Excluir</button></div></div>' +
        '<div class="palette" id="palette"></div></aside>' +
        '<section class="wf-center"><div class="wf-toolbar">' +
        '<button class="btn sm" data-tool="add" title="Adiciona uma etapa (ligada à etapa selecionada)">+ Etapa</button>' +
        '<button class="btn sm" data-tool="layout" title="Organiza as etapas em colunas por fase">Organizar</button>' +
        '<span class="sep"></span>' +
        '<button class="btn sm icon" data-tool="zout" aria-label="Diminuir zoom">−</button><span class="zoom" id="zoom">100%</span><button class="btn sm icon" data-tool="zin" aria-label="Aumentar zoom">+</button>' +
        '<button class="btn sm" data-tool="fit">Ajustar</button>' +
        '<span class="spacer"></span><span id="wf-status"></span></div>' +
        '<div class="canvas" id="canvas"></div></section>' +
        '<aside class="inspector" id="inspector"></aside>';
      root.dataset.built = '1';
      canvas = new window.WorkflowCanvas($('#canvas'), {
        store: Store,
        getWorkflow: currentWf,
        onSelect: function (sel) { ui.sel = sel; renderInspector(); renderStatus(); },
        onMessage: toast,
        onZoom: function (k) { var z = $('#zoom'); if (z) z.textContent = Math.round(k * 100) + '%'; }
      });
      canvas.sel = ui.sel;
      canvas.render();
      requestAnimationFrame(function () { canvas.fit(); });
    }
    $('#wf-select').innerHTML = s.workflows.length
      ? s.workflows.map(function (w) { return '<option value="' + esc(w.id) + '"' + (wf && w.id === wf.id ? ' selected' : '') + '>' + esc(w.name) + '</option>'; }).join('')
      : '<option>Nenhum workflow</option>';
    renderPalette();
    if (canvas) { canvas.sel = ui.sel; canvas.render(); }
    renderInspector();
    renderStatus();
    var center = $('.wf-center');
    var emptyMsg = $('#wf-empty');
    if (!wf) {
      if (!emptyMsg) {
        center.insertAdjacentHTML('beforeend', '<div class="empty-state" id="wf-empty" style="position:absolute;inset:0;background:var(--bg)"><div class="big">⇢</div><p>Um workflow liga agentes, skills e personas em etapas. Crie o primeiro para começar.</p><button class="btn primary" data-wf="new">Criar workflow</button></div>');
      }
    } else if (emptyMsg) emptyMsg.remove();
  }

  function renderPalette() {
    var s = Store.state;
    function group(kind, cls, title, items, avatar) {
      return '<div class="pal-group"><h4>' + title + ' <button class="btn ghost sm" data-goto="' + kind + '">editar</button></h4><div class="pal-items">' +
        (items.length ? items.map(function (it) {
          return '<div class="pal-item ' + cls + '" draggable="true" tabindex="0" data-kind="' + cls + '" data-id="' + esc(it.id) + '" title="Arraste para o canvas ou clique para adicionar à etapa selecionada">' +
            avatar(it) + '<span class="name">' + esc(it.name) + '</span><span class="grip">⋮⋮</span></div>';
        }).join('') : '<p class="hint">Nenhum ainda.</p>') + '</div></div>';
    }
    $('#palette').innerHTML =
      '<p class="hint">Arraste um <b>agente</b> para o canvas para criar uma etapa. Solte <b>skills</b> e <b>personas</b> em cima de uma etapa. Ou clique num item para aplicá-lo à etapa selecionada.</p>' +
      group('agents', 'agent', 'Agentes', s.agents, function (it) { return '<span class="avatar sm" style="--c:' + esc(it.color) + '">' + esc(initials(it.name)) + '</span>'; }) +
      group('skills', 'skill', 'Skills', s.skills, function () { return '<span style="color:var(--skill)">◆</span>'; }) +
      group('personas', 'persona', 'Personas', s.personas, function (it) { return '<span class="avatar sm" style="--c:' + esc(it.color || '#db2777') + '">' + esc(initials(it.name)) + '</span>'; });
  }

  function renderStatus() {
    var wf = currentWf();
    var el = $('#wf-status');
    if (!el) return;
    if (!wf) { el.innerHTML = ''; return; }
    var plan = Exporter.planWorkflow(Store.state, wf);
    el.innerHTML = plan.errors.length
      ? '<span class="status-badge err" title="' + esc(plan.errors.join('\n')) + '">● ' + plan.errors.length + ' problema' + (plan.errors.length > 1 ? 's' : '') + '</span>'
      : '<span class="status-badge ok">● Pronto: ' + plan.steps.length + ' etapa' + (plan.steps.length > 1 ? 's' : '') + ' em ' + plan.phases.length + ' fase' + (plan.phases.length > 1 ? 's' : '') + '</span>';
  }

  function checklist(name, items, selected, emptyText) {
    if (!items.length) return '<div class="checklist"><span class="empty">' + emptyText + '</span></div>';
    return '<div class="checklist">' + items.map(function (it) {
      return '<label class="check"><input type="checkbox" data-list="' + name + '" value="' + esc(it.id) + '"' + (selected.indexOf(it.id) >= 0 ? ' checked' : '') + '> ' + esc(it.name) + '</label>';
    }).join('') + '</div>';
  }

  function runCommands(slug) {
    return '<div class="field"><span>Executar no terminal (pasta exportada)</span>' +
      '<div class="cmd"><code>' + esc('./rodar.sh ' + slug + ' "seu briefing"') + '</code><button data-copy="' + esc('./rodar.sh ' + slug + ' "seu briefing"') + '">Copiar</button></div></div>' +
      '<div class="field"><span>Ou dentro do Claude Code</span>' +
      '<div class="cmd"><code>' + esc('/' + Exporter.COMMAND + ' ' + slug) + '</code><button data-copy="' + esc('/' + Exporter.COMMAND + ' ' + slug) + '">Copiar</button></div>' +
      '<small class="hint">Sem briefing no comando, vale o briefing padrão acima. Exporte de novo sempre que mudar o workflow.</small></div>';
  }

  function renderInspector() {
    var el = $('#inspector');
    if (!el) return;
    var wf = currentWf();
    var s = Store.state;
    if (!wf) { el.innerHTML = ''; return; }
    var plan = Exporter.planWorkflow(s, wf);
    var sel = ui.sel;
    var node = sel && sel.type === 'node' ? byId(wf.nodes, sel.id) : null;

    if (node) {
      var step = plan.steps.filter(function (x) { return x.id === node.id; })[0];
      el.innerHTML = '<div class="insp-inner" data-scope="node">' +
        '<div class="insp-head"><span class="step-badge">' + (step ? step.num : '?') + '</span><div><div class="eyebrow">Etapa' + (step ? ' · fase ' + step.phase : '') + '</div><h3>Configurar etapa</h3></div>' +
        '<button class="btn ghost sm" style="margin-left:auto" data-insp="deselect">Fechar</button></div>' +
        field('Título', 'title', node.title, { placeholder: 'Ex.: Entrevistas sintéticas' }) +
        '<label class="field"><span>Agente responsável</span><select class="select" data-field="agentId"><option value="">— escolha um agente —</option>' +
        s.agents.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === node.agentId ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></label>' +
        field('Tarefa', 'task', node.task, { textarea: true, rows: 6, placeholder: 'O que o agente deve fazer nesta etapa e o que deve entregar.' }) +
        '<div class="field"><span>Skills que o agente deve seguir</span>' + checklist('skillIds', s.skills, node.skillIds, 'Crie skills na aba Skills.') + '</div>' +
        '<div class="field"><span>Personas sintéticas</span>' + checklist('personaIds', s.personas, node.personaIds, 'Crie personas na aba Personas.') +
        '<label class="check" style="margin-top:4px"><input type="checkbox" data-field="perPersona"' + (node.perPersona ? ' checked' : '') + '> <span>Uma execução por persona <span class="hint">(ex.: uma entrevista para cada)</span></span></label></div>' +
        field('Nome do arquivo de resultado', 'output', node.output, { placeholder: 'Ex.: backlog (vira 05-backlog.md)' }) +
        '<div id="insp-io">' + ioHtml(step) + '</div>' +
        '<button class="btn danger" data-insp="delete-node">Excluir etapa</button>' +
        '</div>';
      return;
    }

    if (sel && sel.type === 'edge') {
      var a = byId(wf.nodes, sel.from);
      var b = byId(wf.nodes, sel.to);
      var na = plan.steps.filter(function (x) { return x.id === sel.from; })[0];
      var nb = plan.steps.filter(function (x) { return x.id === sel.to; })[0];
      el.innerHTML = '<div class="insp-inner"><div class="insp-head"><h3>Conexão</h3></div>' +
        '<p>O resultado de <b>' + esc(na ? na.num + '. ' + na.title : (a && a.title) || '?') + '</b> vira entrada de <b>' + esc(nb ? nb.num + '. ' + nb.title : (b && b.title) || '?') + '</b>, que só começa depois.</p>' +
        '<button class="btn danger" data-insp="delete-edge">Remover conexão</button>' +
        '<button class="btn" data-insp="deselect">Voltar ao workflow</button></div>';
      return;
    }

    el.innerHTML = '<div class="insp-inner" data-scope="workflow">' +
      '<div class="insp-head"><span class="kind-icon" style="background:var(--brand-soft);color:var(--brand)">⇢</span><div><div class="eyebrow">Workflow</div><h3>Visão geral</h3></div></div>' +
      field('Nome', 'name', wf.name) +
      field('Descrição', 'description', wf.description, { textarea: true, rows: 2 }) +
      field('Briefing padrão', 'briefing', wf.briefing, { textarea: true, rows: 3, hint: 'Usado quando você roda o comando sem briefing.' }) +
      '<div id="insp-run">' + runCommands(plan.slug) + '</div>' +
      '<div id="insp-plan">' + planHtml(plan) + '</div>' +
      '</div>';
  }

  function ioHtml(step) {
    if (!step) return '';
    return '<div class="field"><span>Entradas</span><div class="io-list">' +
      (step.inputs.length ? step.inputs.map(function (i) { return i.outputs.map(function (o) { return '<code>' + esc(o.file) + '</code>'; }).join(''); }).join('') : '<code>00-briefing.md</code>') +
      '</div></div><div class="field"><span>Saída' + (step.outputs.length > 1 ? 's' : '') + '</span><div class="io-list">' +
      step.outputs.map(function (o) { return '<code>' + esc(o.file) + '</code>'; }).join('') + '</div></div>';
  }

  function planHtml(plan) {
    var issues = plan.errors.map(function (e) { return '<div class="issue err">' + esc(e) + '</div>'; })
      .concat(plan.warnings.map(function (w) { return '<div class="issue warn">' + esc(w) + '</div>'; }));
    return (issues.length ? '<div class="field"><span>Verificação</span><div class="issues">' + issues.join('') + '</div></div>' : '') +
      (plan.phases.length ? '<div class="field"><span>Ordem de execução</span><div class="plan">' + plan.phases.map(function (ph, i) {
        return '<div class="plan-phase"><b>Fase ' + (i + 1) + (ph.length > 1 ? ' · em paralelo' : '') + '</b><ol start="' + ph[0].num + '">' + ph.map(function (st) {
          return '<li>' + esc(st.title) + ' <span class="hint">— ' + esc(st.agent ? st.agent.name : 'sem agente') + (st.perPersona ? ' ×' + st.personas.length : '') + '</span></li>';
        }).join('') + '</ol></div>';
      }).join('') + '</div></div>' : '');
  }

  function refreshInspectorDerived() {
    var wf = currentWf();
    if (!wf) return;
    var plan = Exporter.planWorkflow(Store.state, wf);
    var io = $('#insp-io');
    if (io && ui.sel && ui.sel.type === 'node') {
      io.innerHTML = ioHtml(plan.steps.filter(function (x) { return x.id === ui.sel.id; })[0]);
    }
    var pl = $('#insp-plan');
    if (pl) pl.innerHTML = planHtml(plan);
    var run = $('#insp-run');
    if (run) run.innerHTML = runCommands(plan.slug);
    renderStatus();
  }

  function paletteItem(el) { return { kind: el.dataset.kind, id: el.dataset.id }; }

  function applyPaletteClick(item) {
    var wf = currentWf();
    if (!wf) return;
    var node = ui.sel && ui.sel.type === 'node' ? byId(wf.nodes, ui.sel.id) : null;
    if (node) {
      canvas.applyItem(node, item);
      Store.changed('workflow');
      canvas.select({ type: 'node', id: node.id });
      toast('Adicionado à etapa.');
    } else if (item.kind === 'agent') {
      var r = $('#canvas').getBoundingClientRect();
      canvas.addNode(canvas.toWorld(r.left + r.width / 2, r.top + r.height / 2), item);
    } else {
      toast('Selecione uma etapa no canvas para adicionar esta ' + (item.kind === 'skill' ? 'skill' : 'persona') + '.');
    }
  }

  function bindWorkflows() {
    var root = $('#view-workflows');

    root.addEventListener('dragstart', function (ev) {
      var it = ev.target.closest && ev.target.closest('.pal-item');
      if (!it) return;
      ev.dataTransfer.setData(window.WorkflowCanvas.DRAG_MIME, JSON.stringify(paletteItem(it)));
      ev.dataTransfer.setData('text/plain', it.textContent);
      ev.dataTransfer.effectAllowed = 'copy';
    });

    root.addEventListener('keydown', function (ev) {
      var it = ev.target.closest('.pal-item');
      if (it && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); applyPaletteClick(paletteItem(it)); }
    });

    root.addEventListener('click', function (ev) {
      var t = ev.target;
      var pal = t.closest('.pal-item');
      if (pal) { applyPaletteClick(paletteItem(pal)); return; }
      var go = t.closest('[data-goto]');
      if (go) { show(go.dataset.goto); return; }
      var cp = t.closest('[data-copy]');
      if (cp) { copy(cp.dataset.copy); return; }

      var wfBtn = t.closest('[data-wf]');
      var wf = currentWf();
      if (wfBtn) {
        var a = wfBtn.dataset.wf;
        if (a === 'new') {
          var name = window.prompt('Nome do novo workflow:', 'Novo workflow');
          if (name == null) return;
          newWorkflow(name.trim() || 'Novo workflow');
        } else if (a === 'dup' && wf) {
          var c = JSON.parse(JSON.stringify(wf));
          c.id = Store.uid('wf');
          c.name = wf.name + ' (cópia)';
          Store.state.workflows.push(c);
          ui.wfId = c.id;
          Store.changed('workflows');
        } else if (a === 'del' && wf) {
          if (!window.confirm('Excluir o workflow "' + wf.name + '"? Skills, agentes e personas continuam na biblioteca.')) return;
          Store.state.workflows = Store.state.workflows.filter(function (w) { return w.id !== wf.id; });
          ui.wfId = null;
          Store.changed('workflows');
        }
        ui.sel = null;
        renderWorkflows();
        requestAnimationFrame(function () { canvas.fit(); });
        return;
      }

      var tool = t.closest('[data-tool]');
      if (tool && wf) {
        var k = tool.dataset.tool;
        if (k === 'add') {
          var r = $('#canvas').getBoundingClientRect();
          var sel = ui.sel && ui.sel.type === 'node' ? byId(wf.nodes, ui.sel.id) : null;
          var pos = sel ? { x: sel.x + 125 + 310, y: sel.y + 30 } : canvas.toWorld(r.left + r.width / 2, r.top + r.height / 2);
          canvas.addNode(pos, null);
        }
        if (k === 'layout' && !canvas.autoLayout()) toast('Remova o ciclo antes de organizar.');
        if (k === 'zin') canvas.zoomBy(1.2);
        if (k === 'zout') canvas.zoomBy(1 / 1.2);
        if (k === 'fit') canvas.fit();
        return;
      }

      var ins = t.closest('[data-insp]');
      if (ins) {
        var act = ins.dataset.insp;
        if (act === 'deselect') canvas.select(null);
        if (act === 'delete-node' || act === 'delete-edge') canvas.deleteSelection();
      }
    });

    root.addEventListener('change', function (ev) {
      if (ev.target.id === 'wf-select') {
        ui.wfId = ev.target.value;
        ui.sel = null;
        renderWorkflows();
        requestAnimationFrame(function () { canvas.fit(); });
        return;
      }
      handleInspectorInput(ev, true);
    });
    root.addEventListener('input', function (ev) { handleInspectorInput(ev, false); });

    document.addEventListener('keydown', function (ev) {
      if (ui.view !== 'workflows' || !ui.sel) return;
      if (ev.target.closest('input, textarea, select, [contenteditable]')) return;
      if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); canvas.deleteSelection(); }
      if (ev.key === 'Escape') canvas.select(null);
    });
  }

  function handleInspectorInput(ev, isChange) {
    var t = ev.target;
    var scopeEl = t.closest('[data-scope]');
    if (!scopeEl || !t.closest('#inspector')) return;
    var wf = currentWf();
    var scope = scopeEl.dataset.scope;
    var isToggle = t.type === 'checkbox' || t.tagName === 'SELECT';
    if (isToggle !== isChange) return; // texto no "input", seleções no "change"

    if (scope === 'workflow' && t.dataset.field) {
      wf[t.dataset.field] = t.value;
      Store.changed('workflow');
      if (t.dataset.field === 'name') {
        var opt = $('#wf-select option[value="' + CSS.escape(wf.id) + '"]');
        if (opt) opt.textContent = wf.name;
      }
      refreshInspectorDerived();
      return;
    }
    if (scope === 'node') {
      var node = byId(wf.nodes, ui.sel.id);
      if (!node) return;
      if (t.dataset.list) {
        var list = node[t.dataset.list];
        var i = list.indexOf(t.value);
        if (t.checked && i < 0) list.push(t.value);
        if (!t.checked && i >= 0) list.splice(i, 1);
      } else if (t.dataset.field) {
        node[t.dataset.field] = t.type === 'checkbox' ? t.checked : (t.value || (t.dataset.field === 'agentId' ? null : ''));
      }
      Store.changed('workflow');
      canvas.render();
      refreshInspectorDerived();
    }
  }

  // ---------- exportar ----------

  function renderExport() {
    var s = Store.state;
    var files = Exporter.buildFiles(s);
    var v = Exporter.validate(s);
    if (!files.some(function (f) { return f.path === ui.file; })) ui.file = 'README.md';
    var sl = Exporter.slugs(s);
    var fsApi = 'showDirectoryPicker' in window;

    var tree = '';
    var lastDir = null;
    files.slice().sort(function (a, b) {
      var da = a.path.indexOf('/') < 0 ? '' : a.path.replace(/\/[^/]+$/, '');
      var db = b.path.indexOf('/') < 0 ? '' : b.path.replace(/\/[^/]+$/, '');
      return da === db ? a.path.localeCompare(b.path) : da.localeCompare(db);
    }).forEach(function (f) {
      var dir = f.path.indexOf('/') < 0 ? '' : f.path.replace(/\/[^/]+$/, '');
      if (dir !== lastDir) { tree += '<div class="dir">' + esc(dir ? dir + '/' : 'squad-ia/') + '</div>'; lastDir = dir; }
      tree += '<button data-file="' + esc(f.path) + '" aria-current="' + (f.path === ui.file) + '" title="' + esc(f.path) + '">' + esc(f.path.split('/').pop()) + '</button>';
    });
    var cur = files.filter(function (f) { return f.path === ui.file; })[0];

    $('#view-exportar').innerHTML = '<div class="export"><div class="export-inner"><div class="col">' +
      '<div class="card"><h3>Seu squad</h3><div class="stats">' +
      [['skills', 'Skills'], ['agents', 'Agentes'], ['personas', 'Personas'], ['workflows', 'Workflows']].map(function (k) {
        return '<div class="stat"><b>' + s[k[0]].length + '</b><small>' + k[1] + '</small></div>';
      }).join('') + '</div>' +
      (v.errors.length || v.warnings.length ? '<div class="issues">' +
        v.errors.map(function (e) { return '<div class="issue err">' + esc(e) + '</div>'; }).join('') +
        v.warnings.map(function (w) { return '<div class="issue warn">' + esc(w) + '</div>'; }).join('') + '</div>'
        : '<div class="issue" style="background:var(--ok-soft);color:var(--ok)">Tudo certo para exportar.</div>') +
      '</div>' +
      '<div class="card"><h3>1. Exporte o projeto</h3><div class="btn-stack">' +
      '<button class="btn primary" data-exp="zip">⬇ Baixar projeto (.zip)</button>' +
      '<button class="btn" data-exp="folder"' + (fsApi ? '' : ' disabled title="Disponível no Chrome e no Edge"') + '>📁 Salvar direto numa pasta' + (fsApi ? '' : ' (Chrome/Edge)') + '</button>' +
      '</div><p class="hint">Salvar numa pasta atualiza os arquivos do squad sem apagar seus resultados em <code>outputs/</code>. Itens que você excluiu no estúdio não são apagados da pasta.</p></div>' +
      '<div class="card"><h3>2. Execute com um comando</h3><ol class="steps-howto">' +
      '<li>Tenha o <a href="https://code.claude.com/docs" target="_blank" rel="noopener">Claude Code</a> instalado e logado (<code>claude</code> no terminal).</li>' +
      '<li>Abra o terminal na pasta exportada e rode:</li></ol>' +
      (s.workflows.length ? s.workflows.map(function (w) {
        var cmd = './rodar.sh ' + sl.workflows[w.id] + ' "seu briefing"';
        return '<div class="field"><span>' + esc(w.name) + '</span><div class="cmd"><code>' + esc(cmd) + '</code><button data-copy="' + esc(cmd) + '">Copiar</button></div></div>';
      }).join('') : '<p class="hint">Crie um workflow primeiro.</p>') +
      '<p class="hint">O Claude segue as fases na ordem, chama cada agente com as skills e personas da etapa e grava um arquivo por etapa, mais <code>RESUMO.md</code>, em <code>outputs/&lt;workflow&gt;/&lt;data&gt;/</code>. Na primeira vez, rode <code>chmod +x rodar.sh</code>. No Windows use <code>.\\rodar.ps1</code>.</p></div>' +
      '<div class="card"><h3>Backup e compartilhamento</h3><div class="btn-stack">' +
      '<button class="btn" data-exp="json">⬇ Exportar squad.json</button>' +
      '<label class="btn">⬆ Importar squad.json<input type="file" accept=".json,application/json" data-exp-import hidden></label>' +
      '<button class="btn danger" data-exp="reset">Restaurar squad de exemplo</button>' +
      '</div><p class="hint">Seu squad fica salvo neste navegador. O <code>squad.json</code> também vai dentro do .zip, para reimportar e editar depois.</p></div>' +
      '</div><div class="col"><div class="card files"><nav class="file-tree" aria-label="Arquivos gerados">' + tree + '</nav>' +
      '<div class="file-view"><header><span>' + esc(cur ? cur.path : '') + '</span><button class="btn sm" data-copy-file>Copiar conteúdo</button></header>' +
      '<pre>' + esc(cur ? cur.content || '(arquivo vazio)' : '') + '</pre></div></div></div>' +
      '</div></div>';
  }

  function zipName() {
    var base = Exporter.slugify(Store.state.context.productName || '', '').replace(/-exemplo$/, '');
    return 'squad-ia' + (base ? '-' + base : '');
  }

  function bindExport() {
    var root = $('#view-exportar');
    root.addEventListener('click', function (ev) {
      var t = ev.target;
      var f = t.closest('[data-file]');
      if (f) { ui.file = f.dataset.file; renderExport(); return; }
      var cp = t.closest('[data-copy]');
      if (cp) { copy(cp.dataset.copy); return; }
      if (t.closest('[data-copy-file]')) {
        var file = Exporter.buildFiles(Store.state).filter(function (x) { return x.path === ui.file; })[0];
        if (file) navigator.clipboard.writeText(file.content).then(function () { toast('Conteúdo copiado.'); });
        return;
      }
      var b = t.closest('[data-exp]');
      if (!b) return;
      var act = b.dataset.exp;
      var v = Exporter.validate(Store.state);
      if ((act === 'zip' || act === 'folder') && v.errors.length &&
        !window.confirm('Há ' + v.errors.length + ' problema(s) que vão atrapalhar a execução:\n\n- ' + v.errors.join('\n- ') + '\n\nExportar mesmo assim?')) return;

      if (act === 'zip') {
        var name = zipName();
        var files = Exporter.buildFiles(Store.state).map(function (x) { return { path: name + '/' + x.path, content: x.content, executable: x.executable }; });
        download(name + '.zip', window.SquadZip.makeZip(files), 'application/zip');
        toast('Projeto exportado: ' + name + '.zip');
      }
      if (act === 'folder') saveToFolder();
      if (act === 'json') {
        download('squad.json', JSON.stringify(Store.state, null, 2), 'application/json');
      }
      if (act === 'reset') {
        if (!window.confirm('Substituir o squad atual pelo exemplo? Exporte o squad.json antes se quiser guardar o atual.')) return;
        Store.reset();
        ui.wfId = null; ui.sel = null;
        renderExport();
        toast('Squad de exemplo restaurado.');
      }
    });
    root.addEventListener('change', function (ev) {
      if (!ev.target.matches('[data-exp-import]')) return;
      var file = ev.target.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var data = JSON.parse(text);
        if (!window.confirm('Substituir o squad atual pelo de "' + file.name + '"?')) return;
        Store.replace(data);
        ui.wfId = null; ui.sel = null;
        renderExport();
        toast('Squad importado.');
      }).catch(function () { toast('Não consegui ler esse arquivo. Ele precisa ser um squad.json.'); });
    });
  }

  function saveToFolder() {
    window.showDirectoryPicker({ mode: 'readwrite', id: 'squad-ia' }).then(function (dir) {
      var files = Exporter.buildFiles(Store.state);
      return files.reduce(function (p, f) {
        return p.then(function () {
          var parts = f.path.split('/');
          var name = parts.pop();
          return parts.reduce(function (dp, part) {
            return dp.then(function (d) { return d.getDirectoryHandle(part, { create: true }); });
          }, Promise.resolve(dir)).then(function (d) {
            return d.getFileHandle(name, { create: true });
          }).then(function (fh) {
            return fh.createWritable().then(function (w) { return w.write(f.content).then(function () { return w.close(); }); });
          });
        });
      }, Promise.resolve()).then(function () {
        toast(files.length + ' arquivos salvos em "' + dir.name + '".');
      });
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      toast('Não foi possível salvar na pasta: ' + (e && e.message ? e.message : e));
    });
  }

  // ---------- inicialização ----------

  function renderSaved() {
    var el = $('#saved');
    if (!el) return;
    el.textContent = Store.savedAt ? 'Salvo neste navegador às ' + Store.savedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Salvo neste navegador';
  }

  function init() {
    Store.load();
    Store.subscribe(function (what) {
      if (what === 'saved') { renderSaved(); return; }
      if (what === 'all') {
        $('#view-workflows').dataset.built = '';
        canvas = null;
      }
      renderTabs();
    });
    $('#tabs').addEventListener('click', function (ev) {
      var t = ev.target.closest('.tab');
      if (t) show(t.dataset.view);
    });
    bindLibrary();
    bindWorkflows();
    bindExport();
    $('#view-contexto').addEventListener('input', function (ev) {
      var f = ev.target.dataset.field;
      if (!f) return;
      Store.state.context[f] = ev.target.value;
      Store.changed('context');
    });
    var start = 'workflows';
    try { start = localStorage.getItem('squad-ia:view') || start; } catch (e) { /* ok */ }
    if (location.hash.slice(1)) start = location.hash.slice(1);
    show(['contexto', 'skills', 'agents', 'personas', 'workflows', 'exportar'].indexOf(start) >= 0 ? start : 'workflows');
    renderSaved();
    window.addEventListener('resize', function () { if (ui.view === 'workflows' && canvas) canvas.applyView(); });
  }

  init();
})();
