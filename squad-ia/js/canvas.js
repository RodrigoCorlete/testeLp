/* Canvas do workflow: etapas como cartões, conexões como setas.
   - arraste um agente/skill/persona da paleta para o canvas ou para uma etapa
   - arraste a bolinha da direita de uma etapa até outra para conectar
   - arraste o fundo para mover a vista; roda do mouse dá zoom */
(function (root) {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var NODE_W = 250;
  var PORT_Y = 30;
  var DRAG_MIME = 'application/x-squad-item';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function findById(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /**
   * @param {HTMLElement} el elemento .canvas
   * @param {{store:object, getWorkflow:function():object, onChange:function(), onSelect:function(sel)}} opts
   */
  function WorkflowCanvas(el, opts) {
    this.el = el;
    this.opts = opts;
    this.view = { x: 40, y: 40, k: 1 };
    this.sel = null; // {type:'node', id} | {type:'edge', from, to}
    this.drag = null;

    this.world = document.createElement('div');
    this.world.className = 'world';
    this.svg = document.createElementNS(SVGNS, 'svg');
    this.svg.setAttribute('class', 'edges');
    this.svg.innerHTML = '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path d="M0,0 L10,5 L0,10 z" fill="#a3a8c3"/></marker>' +
      '<marker id="arrow-sel" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path d="M0,0 L10,5 L0,10 z" fill="#4f46e5"/></marker></defs><g class="edge-layer"></g><path class="edge-temp" d="" style="display:none"/>';
    this.nodesLayer = document.createElement('div');
    this.world.appendChild(this.svg);
    this.world.appendChild(this.nodesLayer);
    this.empty = document.createElement('div');
    this.empty.className = 'canvas-empty';
    this.help = document.createElement('div');
    this.help.className = 'canvas-help';
    this.help.textContent = 'Arraste da paleta • ligue a bolinha ● à próxima etapa • Del remove • roda do mouse = zoom';
    el.appendChild(this.world);
    el.appendChild(this.empty);
    el.appendChild(this.help);

    this._bind();
    this.applyView();
  }

  WorkflowCanvas.DRAG_MIME = DRAG_MIME;

  var P = WorkflowCanvas.prototype;

  P.wf = function () { return this.opts.getWorkflow(); };
  P.state = function () { return this.opts.store.state; };

  P.applyView = function () {
    this.world.style.transform = 'translate(' + this.view.x + 'px,' + this.view.y + 'px) scale(' + this.view.k + ')';
    if (this.opts.onZoom) this.opts.onZoom(this.view.k);
  };

  P.toWorld = function (clientX, clientY) {
    var r = this.el.getBoundingClientRect();
    return { x: (clientX - r.left - this.view.x) / this.view.k, y: (clientY - r.top - this.view.y) / this.view.k };
  };

  P.select = function (sel) {
    this.sel = sel;
    this.render();
    this.opts.onSelect(sel);
  };

  // ---------- renderização ----------

  P.render = function () {
    var wf = this.wf();
    var st = this.state();
    if (!wf) { this.nodesLayer.innerHTML = ''; this.svg.querySelector('.edge-layer').innerHTML = ''; return; }
    var plan = root.SquadExporter.planWorkflow(st, wf);
    var stepOf = {};
    plan.steps.forEach(function (s) { stepOf[s.id] = s; });
    var self = this;

    this.nodesLayer.innerHTML = wf.nodes.map(function (n) {
      var agent = findById(st.agents, n.agentId);
      var step = stepOf[n.id];
      var title = (n.title || '').trim() || (agent ? agent.name : 'Nova etapa');
      var chips = [];
      (n.skillIds || []).forEach(function (id) {
        var s = findById(st.skills, id);
        if (s) chips.push('<span class="chip skill" title="Skill"><span>◆ ' + esc(s.name) + '</span><button class="chip-x" data-remove="skill" data-item="' + esc(id) + '" aria-label="Remover skill">×</button></span>');
      });
      (n.personaIds || []).forEach(function (id) {
        var p = findById(st.personas, id);
        if (p) chips.push('<span class="chip persona" title="Persona sintética"><span>● ' + esc(p.name) + '</span><button class="chip-x" data-remove="persona" data-item="' + esc(id) + '" aria-label="Remover persona">×</button></span>');
      });
      if (n.perPersona && (n.personaIds || []).length) chips.push('<span class="chip multi" title="Uma execução do agente por persona">×' + n.personaIds.length + ' execuções</span>');
      var out = step ? step.outputs.map(function (o) { return o.file; }) : [];
      var outText = out.length > 1 ? out[0].replace(/--[^.]+\.md$/, '--<persona>.md') : (out[0] || '');
      var invalid = !agent;
      var sel = self.sel && self.sel.type === 'node' && self.sel.id === n.id;
      return '<div class="node' + (sel ? ' selected' : '') + (invalid ? ' invalid' : '') + '" data-id="' + esc(n.id) + '" style="left:' + n.x + 'px;top:' + n.y + 'px;--c:' + esc(agent ? agent.color : '#c4c8da') + '">' +
        '<div class="port port-in" title="Entrada"></div>' +
        '<div class="port port-out" title="Arraste até a próxima etapa"></div>' +
        '<div class="node-head"><span class="step-badge">' + (step ? step.num : '?') + '</span><span class="node-title">' + esc(title) + '</span>' +
        (step ? '<span class="phase-tag">fase ' + step.phase + '</span>' : '') + '</div>' +
        (agent
          ? '<div class="node-agent"><span class="avatar sm" style="--c:' + esc(agent.color) + '">' + esc(initials(agent.name)) + '</span>' + esc(agent.name) + '</div>'
          : '<div class="node-agent missing">Sem agente — arraste um agente aqui</div>') +
        (chips.length ? '<div class="node-chips">' + chips.join('') + '</div>' : '') +
        (outText ? '<div class="node-out" title="' + esc(out.join('\n')) + '">→ ' + esc(outText) + '</div>' : '') +
        '</div>';
    }).join('');

    this.renderEdges();

    this.empty.innerHTML = wf.nodes.length ? '' :
      '<div><b>Canvas vazio</b><br>Arraste um <b>agente</b> da paleta à esquerda para criar a primeira etapa. Depois solte <b>skills</b> e <b>personas</b> em cima dela e ligue as etapas na ordem.</div>';
  };

  P.portPos = function (n, side) {
    var el = this.nodesLayer.querySelector('.node[data-id="' + CSS.escape(n.id) + '"]');
    var w = el ? el.offsetWidth : NODE_W;
    return side === 'out' ? { x: n.x + w, y: n.y + PORT_Y } : { x: n.x, y: n.y + PORT_Y };
  };

  function curve(a, b) {
    var dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
    return 'M' + a.x + ',' + a.y + ' C' + (a.x + dx) + ',' + a.y + ' ' + (b.x - dx) + ',' + b.y + ' ' + b.x + ',' + b.y;
  }

  P.renderEdges = function () {
    var wf = this.wf();
    var self = this;
    var byId = {};
    var maxX = 0;
    var maxY = 0;
    wf.nodes.forEach(function (n) { byId[n.id] = n; maxX = Math.max(maxX, n.x + 400); maxY = Math.max(maxY, n.y + 400); });
    this.svg.setAttribute('width', Math.max(maxX, 2000));
    this.svg.setAttribute('height', Math.max(maxY, 1400));
    var html = '';
    wf.edges.forEach(function (e) {
      var a = byId[e.from];
      var b = byId[e.to];
      if (!a || !b) return;
      var p1 = self.portPos(a, 'out');
      var p2 = self.portPos(b, 'in');
      p2 = { x: p2.x - 2, y: p2.y };
      var d = curve(p1, p2);
      var sel = self.sel && self.sel.type === 'edge' && self.sel.from === e.from && self.sel.to === e.to;
      html += '<path class="edge' + (sel ? ' selected' : '') + '" d="' + d + '" marker-end="url(#' + (sel ? 'arrow-sel' : 'arrow') + ')"/>';
      html += '<path class="edge-hit" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '" d="' + d + '"><title>Clique para selecionar a conexão</title></path>';
      if (sel) {
        var mx = (p1.x + p2.x) / 2;
        var my = (p1.y + p2.y) / 2;
        html += '<g class="edge-del" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '"><title>Remover conexão</title><circle cx="' + mx + '" cy="' + my + '" r="10"/><text x="' + mx + '" y="' + my + '">×</text></g>';
      }
    });
    this.svg.querySelector('.edge-layer').innerHTML = html;
  };

  // ---------- operações ----------

  P.addNode = function (pos, item) {
    var wf = this.wf();
    var n = {
      id: this.opts.store.uid('n'),
      x: Math.max(0, Math.round(pos.x - NODE_W / 2)),
      y: Math.max(0, Math.round(pos.y - 30)),
      agentId: null, title: '', task: '', skillIds: [], personaIds: [], perPersona: false, output: ''
    };
    if (item) this.applyItem(n, item);
    if (!item || item.kind !== 'agent') n.title = n.title || 'Nova etapa';
    wf.nodes.push(n);
    // conecta automaticamente à etapa selecionada, para montar a sequência rápido
    if (this.sel && this.sel.type === 'node' && findById(wf.nodes, this.sel.id)) {
      wf.edges.push({ from: this.sel.id, to: n.id });
    }
    this.opts.store.changed('workflow');
    this.select({ type: 'node', id: n.id });
    return n;
  };

  P.applyItem = function (n, item) {
    if (item.kind === 'agent') n.agentId = item.id;
    if (item.kind === 'skill' && n.skillIds.indexOf(item.id) < 0) n.skillIds.push(item.id);
    if (item.kind === 'persona' && n.personaIds.indexOf(item.id) < 0) n.personaIds.push(item.id);
  };

  P.reaches = function (from, to) {
    var wf = this.wf();
    var stack = [from];
    var seen = {};
    while (stack.length) {
      var cur = stack.pop();
      if (cur === to) return true;
      if (seen[cur]) continue;
      seen[cur] = true;
      wf.edges.forEach(function (e) { if (e.from === cur) stack.push(e.to); });
    }
    return false;
  };

  /** @returns {string|null} mensagem de erro, ou null se conectou */
  P.connect = function (from, to) {
    var wf = this.wf();
    if (from === to) return null;
    if (wf.edges.some(function (e) { return e.from === from && e.to === to; })) return 'Essas etapas já estão conectadas.';
    if (this.reaches(to, from)) return 'Essa conexão criaria um ciclo: o workflow precisa sempre ir para frente.';
    wf.edges.push({ from: from, to: to });
    this.opts.store.changed('workflow');
    this.select({ type: 'edge', from: from, to: to });
    return null;
  };

  P.deleteSelection = function () {
    var wf = this.wf();
    var sel = this.sel;
    if (!wf || !sel) return;
    if (sel.type === 'node') {
      wf.nodes = wf.nodes.filter(function (n) { return n.id !== sel.id; });
      wf.edges = wf.edges.filter(function (e) { return e.from !== sel.id && e.to !== sel.id; });
    } else if (sel.type === 'edge') {
      wf.edges = wf.edges.filter(function (e) { return !(e.from === sel.from && e.to === sel.to); });
    }
    this.opts.store.changed('workflow');
    this.select(null);
  };

  /** Organiza as etapas em colunas por fase. */
  P.autoLayout = function () {
    var wf = this.wf();
    var plan = root.SquadExporter.planWorkflow(this.state(), wf);
    if (plan.steps.length < wf.nodes.length) return false; // há ciclo
    var byId = {};
    wf.nodes.forEach(function (n) { byId[n.id] = n; });
    var tallest = Math.max.apply(null, plan.phases.map(function (p) { return p.length; }).concat([1]));
    plan.phases.forEach(function (phase, i) {
      var offset = (tallest - phase.length) * 105;
      phase.forEach(function (s, j) {
        var n = byId[s.id];
        n.x = 40 + i * 310;
        n.y = 40 + offset + j * 210;
      });
    });
    this.opts.store.changed('workflow');
    this.render();
    this.fit();
    return true;
  };

  P.zoomBy = function (factor, cx, cy) {
    var r = this.el.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    var k = Math.min(1.6, Math.max(0.35, this.view.k * factor));
    var wx = (cx - r.left - this.view.x) / this.view.k;
    var wy = (cy - r.top - this.view.y) / this.view.k;
    this.view.k = k;
    this.view.x = cx - r.left - wx * k;
    this.view.y = cy - r.top - wy * k;
    this.applyView();
  };

  P.fit = function () {
    var wf = this.wf();
    var r = this.el.getBoundingClientRect();
    if (!wf || !wf.nodes.length || !r.width) { this.view = { x: 40, y: 40, k: 1 }; this.applyView(); return; }
    var self = this;
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    wf.nodes.forEach(function (n) {
      var el = self.nodesLayer.querySelector('.node[data-id="' + CSS.escape(n.id) + '"]');
      var w = el ? el.offsetWidth : NODE_W;
      var h = el ? el.offsetHeight : 150;
      x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y);
      x2 = Math.max(x2, n.x + w); y2 = Math.max(y2, n.y + h);
    });
    var pad = 60;
    var k = Math.min(1.1, Math.max(0.5, Math.min((r.width - pad * 2) / (x2 - x1), (r.height - pad * 2) / (y2 - y1))));
    this.view.k = k;
    // centraliza; se não couber, mostra o começo do fluxo (esquerda/topo)
    this.view.x = Math.max(pad / 2, (r.width - (x2 - x1) * k) / 2) - x1 * k;
    this.view.y = Math.max(pad / 2, (r.height - (y2 - y1) * k) / 2) - y1 * k;
    this.applyView();
  };

  // ---------- eventos ----------

  P._bind = function () {
    var self = this;
    var el = this.el;
    var temp = this.svg.querySelector('.edge-temp');

    el.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || !self.wf()) return;
      var t = ev.target;
      var nodeEl = t.closest('.node');

      if (t.closest('.chip-x')) return; // tratado no click
      var del = t.closest('.edge-del');
      if (del) return;

      if (t.closest('.port-out') && nodeEl) {
        ev.preventDefault();
        var n = findById(self.wf().nodes, nodeEl.dataset.id);
        self.drag = { type: 'connect', from: n.id, start: self.portPos(n, 'out') };
        temp.style.display = '';
        el.setPointerCapture(ev.pointerId);
        return;
      }
      if (nodeEl) {
        var node = findById(self.wf().nodes, nodeEl.dataset.id);
        var w = self.toWorld(ev.clientX, ev.clientY);
        self.drag = { type: 'node', id: node.id, dx: w.x - node.x, dy: w.y - node.y, moved: false, el: nodeEl };
        if (!(self.sel && self.sel.type === 'node' && self.sel.id === node.id)) self.select({ type: 'node', id: node.id });
        self.drag.el = self.nodesLayer.querySelector('.node[data-id="' + CSS.escape(node.id) + '"]');
        el.setPointerCapture(ev.pointerId);
        return;
      }
      var hit = t.closest('.edge-hit');
      if (hit) {
        self.select({ type: 'edge', from: hit.dataset.from, to: hit.dataset.to });
        return;
      }
      self.drag = { type: 'pan', sx: ev.clientX, sy: ev.clientY, vx: self.view.x, vy: self.view.y, moved: false };
      el.classList.add('panning');
      el.setPointerCapture(ev.pointerId);
    });

    el.addEventListener('pointermove', function (ev) {
      var d = self.drag;
      if (!d) return;
      if (d.type === 'pan') {
        self.view.x = d.vx + ev.clientX - d.sx;
        self.view.y = d.vy + ev.clientY - d.sy;
        if (Math.abs(ev.clientX - d.sx) + Math.abs(ev.clientY - d.sy) > 3) d.moved = true;
        self.applyView();
      } else if (d.type === 'node') {
        var w = self.toWorld(ev.clientX, ev.clientY);
        var n = findById(self.wf().nodes, d.id);
        n.x = Math.max(0, Math.round(w.x - d.dx));
        n.y = Math.max(0, Math.round(w.y - d.dy));
        d.moved = true;
        if (d.el) { d.el.style.left = n.x + 'px'; d.el.style.top = n.y + 'px'; }
        self.renderEdges();
      } else if (d.type === 'connect') {
        var p = self.toWorld(ev.clientX, ev.clientY);
        temp.setAttribute('d', curve(d.start, p));
        self.nodesLayer.querySelectorAll('.connect-target').forEach(function (x) { x.classList.remove('connect-target'); });
        var under = document.elementFromPoint(ev.clientX, ev.clientY);
        var target = under && under.closest('.node');
        if (target && target.dataset.id !== d.from) target.classList.add('connect-target');
      }
    });

    function end(ev) {
      var d = self.drag;
      if (!d) return;
      self.drag = null;
      el.classList.remove('panning');
      if (d.type === 'pan' && !d.moved && self.sel) self.select(null);
      if (d.type === 'node' && d.moved) {
        self.opts.store.changed('position');
        // re-render para atualizar a numeração (a ordem dentro de uma fase segue a posição)
        self.render();
      }
      if (d.type === 'connect') {
        temp.style.display = 'none';
        self.nodesLayer.querySelectorAll('.connect-target').forEach(function (x) { x.classList.remove('connect-target'); });
        var under = document.elementFromPoint(ev.clientX, ev.clientY);
        var target = under && under.closest('.node');
        if (target) {
          var msg = self.connect(d.from, target.dataset.id);
          if (msg && self.opts.onMessage) self.opts.onMessage(msg);
        }
      }
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);

    el.addEventListener('click', function (ev) {
      var x = ev.target.closest('.chip-x');
      if (x) {
        var nodeEl = x.closest('.node');
        var n = findById(self.wf().nodes, nodeEl.dataset.id);
        if (x.dataset.remove === 'skill') n.skillIds = n.skillIds.filter(function (i) { return i !== x.dataset.item; });
        if (x.dataset.remove === 'persona') n.personaIds = n.personaIds.filter(function (i) { return i !== x.dataset.item; });
        self.opts.store.changed('workflow');
        self.select({ type: 'node', id: n.id });
        return;
      }
      var del = ev.target.closest('.edge-del');
      if (del) {
        self.sel = { type: 'edge', from: del.dataset.from, to: del.dataset.to };
        self.deleteSelection();
      }
    });

    el.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      if (ev.ctrlKey || Math.abs(ev.deltaY) >= Math.abs(ev.deltaX)) {
        self.zoomBy(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015)), ev.clientX, ev.clientY);
      } else {
        self.view.x -= ev.deltaX;
        self.applyView();
      }
    }, { passive: false });

    // ---------- arrastar da paleta ----------
    el.addEventListener('dragover', function (ev) {
      if (!self.wf() || ev.dataTransfer.types.indexOf(DRAG_MIME) < 0) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'copy';
      el.classList.add('drop-hover');
      self.nodesLayer.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); });
      var nodeEl = ev.target.closest && ev.target.closest('.node');
      if (nodeEl) nodeEl.classList.add('drop-target');
    });
    el.addEventListener('dragleave', function (ev) {
      if (ev.target === el) el.classList.remove('drop-hover');
    });
    el.addEventListener('drop', function (ev) {
      el.classList.remove('drop-hover');
      self.nodesLayer.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); });
      var raw = ev.dataTransfer.getData(DRAG_MIME);
      if (!raw || !self.wf()) return;
      ev.preventDefault();
      var item = JSON.parse(raw);
      var nodeEl = ev.target.closest('.node');
      if (nodeEl) {
        var n = findById(self.wf().nodes, nodeEl.dataset.id);
        self.applyItem(n, item);
        self.opts.store.changed('workflow');
        self.select({ type: 'node', id: n.id });
      } else {
        self.addNode(self.toWorld(ev.clientX, ev.clientY), item);
      }
    });
  };

  root.WorkflowCanvas = WorkflowCanvas;
})(this);
