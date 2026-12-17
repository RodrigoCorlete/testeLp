#!/usr/bin/env node
/* Gera o projeto do Claude Code a partir de um squad.json, sem abrir o estúdio.
   Uso: node scripts/exportar.js [squad.json] <pasta-de-destino>
   Sem squad.json, usa o squad de exemplo. */
'use strict';
const fs = require('fs');
const path = require('path');
const { buildFiles, validate } = require('../js/exporter.js');
const { seed } = require('../js/seed.js');

const args = process.argv.slice(2);
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log('Uso: node scripts/exportar.js [squad.json] <pasta-de-destino>');
  process.exit(args.length ? 0 : 1);
}
const dest = path.resolve(args[args.length - 1]);
const state = args.length > 1 ? JSON.parse(fs.readFileSync(args[0], 'utf8')) : seed();

const v = validate(state);
v.errors.forEach((e) => console.error('ERRO: ' + e));
v.warnings.forEach((w) => console.warn('aviso: ' + w));

for (const f of buildFiles(state)) {
  const target = path.join(dest, f.path);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, f.content);
  if (f.executable) fs.chmodSync(target, 0o755);
}
console.log('Projeto gerado em ' + dest);
process.exit(v.errors.length ? 2 : 0);
