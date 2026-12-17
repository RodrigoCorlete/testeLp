/* Estado do estúdio, salvo no navegador (localStorage). */
(function (root) {
  'use strict';

  var KEY = 'squad-ia:v1';
  var listeners = [];
  var saveTimer = null;

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  /** Garante a forma esperada, para aceitar squad.json antigos ou editados à mão. */
  function normalize(s) {
    s = s && typeof s === 'object' ? s : {};
    var out = {
      version: 1,
      context: Object.assign({ productName: '', description: '', audience: '', goals: '', metrics: '', constraints: '', notes: '' }, s.context || {}),
      skills: Array.isArray(s.skills) ? s.skills : [],
      agents: Array.isArray(s.agents) ? s.agents : [],
      personas: Array.isArray(s.personas) ? s.personas : [],
      workflows: Array.isArray(s.workflows) ? s.workflows : []
    };
    ['skills', 'agents', 'personas', 'workflows'].forEach(function (k) {
      out[k].forEach(function (it) { if (!it.id) it.id = uid(k.slice(0, 2)); if (!it.name) it.name = 'Sem nome'; });
    });
    out.workflows.forEach(function (wf) {
      wf.nodes = Array.isArray(wf.nodes) ? wf.nodes : [];
      wf.edges = Array.isArray(wf.edges) ? wf.edges : [];
      wf.nodes.forEach(function (n) {
        if (!n.id) n.id = uid('n');
        n.x = +n.x || 0; n.y = +n.y || 0;
        n.skillIds = Array.isArray(n.skillIds) ? n.skillIds : [];
        n.personaIds = Array.isArray(n.personaIds) ? n.personaIds : [];
      });
    });
    return out;
  }

  var Store = {
    state: null,
    savedAt: null,

    load: function () {
      var raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { /* modo privado */ }
      if (raw) {
        try { this.state = normalize(JSON.parse(raw)); return; } catch (e) { /* cai no exemplo */ }
      }
      this.state = normalize(root.SquadSeed());
    },

    /** Avisa os ouvintes e agenda o salvamento. */
    changed: function (what) {
      var self = this;
      listeners.forEach(function (fn) { fn(what); });
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { self.persist(); }, 250);
    },

    persist: function () {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.state));
        this.savedAt = new Date();
      } catch (e) {
        this.savedAt = null;
      }
      listeners.forEach(function (fn) { fn('saved'); });
    },

    replace: function (s) {
      this.state = normalize(s);
      this.changed('all');
    },

    reset: function () { this.replace(root.SquadSeed()); },

    subscribe: function (fn) { listeners.push(fn); },

    /** Remove um item e limpa as referências a ele nos workflows. */
    remove: function (kind, id) {
      var s = this.state;
      s[kind] = s[kind].filter(function (it) { return it.id !== id; });
      s.workflows.forEach(function (wf) {
        wf.nodes.forEach(function (n) {
          if (kind === 'agents' && n.agentId === id) n.agentId = null;
          if (kind === 'skills') n.skillIds = n.skillIds.filter(function (x) { return x !== id; });
          if (kind === 'personas') n.personaIds = n.personaIds.filter(function (x) { return x !== id; });
        });
      });
      this.changed(kind);
    },

    /** Workflows que usam um item, para mostrar "usado em". */
    usage: function (kind, id) {
      return this.state.workflows.filter(function (wf) {
        return wf.nodes.some(function (n) {
          if (kind === 'agents') return n.agentId === id;
          if (kind === 'skills') return n.skillIds.indexOf(id) >= 0;
          if (kind === 'personas') return n.personaIds.indexOf(id) >= 0;
          return false;
        });
      });
    },

    uid: uid,
    normalize: normalize
  };

  root.SquadStore = Store;
})(this);
