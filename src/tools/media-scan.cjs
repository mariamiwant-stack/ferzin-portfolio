#!/usr/bin/env node
'use strict';
/*
 * Сканер медиа для портфолио ferzin.
 *
 *   node tools/media-scan.cjs            — обычный режим: ссылки на файлы (для папки-версии)
 *   node tools/media-scan.cjs --inline   — data:URL внутри assets/media.js (для single-file сборки)
 *
 * Смотрит папки assets/media/<slug>/ и перезаписывает assets/media.js.
 * Номер в начале имени — это номер слота: «01-...» → слот 1, «03-...» → слот 3.
 * Пропущенный номер оставляет слот пустым (null). Файлы без номера («extra-...»)
 * попадают в блок «ещё»; подпись берётся из имени без префикса «extra-N-».
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const mediaDir = path.join(root, 'assets', 'media');
const groups = ['umnik', 'whitebird', 'ble', 'mind', 'yookassa', 'advance', 'kamaz', 'certs', 'me'];
const exts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);
const inline = process.argv.includes('--inline');

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif'
};

function nat(a, b) {
  return a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' });
}

const data = {};
let total = 0;

// Подпись для файлов из блока «ещё»: «extra-1-Портрет-ночью.jpg» → «Портрет ночью»
function captionOf(f) {
  return f.replace(/\.[^.]+$/, '')
    .replace(/^extra[-_ ]?\d*[-_ ]?/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}

for (const g of groups) {
  const dir = path.join(mediaDir, g);
  if (!fs.existsSync(dir)) { data[g] = []; continue; }
  const files = fs.readdirSync(dir)
    .filter(f => exts.has(path.extname(f).toLowerCase()) && !f.startsWith('.'))
    .sort(nat);
  // «01-…» ложится в слот 1, «03-…» — в слот 3; пропущенные номера остаются пустыми (null).
  // Файлы без номера («extra-…» или просто имя) уходят в блок «ещё».
  const slots = [];
  const loose = [];
  for (const f of files) {
    const m = f.match(/^(\d+)-/);
    if (m) {
      const i = parseInt(m[1], 10) - 1;
      if (i >= 0 && i < 99) {
        if (slots[i] === undefined) { slots[i] = f; continue; }
      }
    }
    loose.push(f);
  }
  while (slots.length && slots[slots.length - 1] === undefined) slots.pop();
  const list = slots.concat(loose);
  data[g] = list.map(f => {
    if (!f) return null;
    const entry = { name: f };
    if (!/^\d+-/.test(f)) entry.extra = true, entry.cap = captionOf(f);
    if (inline) {
      const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
      entry.src = 'data:' + (MIME[path.extname(f).toLowerCase()] || 'image/jpeg') + ';base64,' + b64;
    } else {
      entry.src = 'assets/media/' + g + '/' + encodeURIComponent(f);
    }
    return entry;
  });
  total += list.filter(Boolean).length;
}

const header = '/* Сгенерировано tools/media-scan.cjs (' + (inline ? 'inline data:URL' : 'относительные пути') + '). Руками не править. */\n';
const body = 'window.FERZIN_MEDIA = ' + JSON.stringify(data, null, 2) + ';\n';
fs.writeFileSync(path.join(root, 'assets', 'media.js'), header + body, 'utf8');

for (const g of groups) {
  const n = data[g].filter(Boolean).length;
  const gaps = data[g].length - n;
  console.log(String(g).padEnd(11) + ' ' + n + ' файл' + (n === 1 ? '' : n >= 2 && n <= 4 ? 'а' : 'ов') + (gaps ? ' (пустых слотов: ' + gaps + ')' : ''));
}
console.log('Всего файлов: ' + total + '. Записано: assets/media.js' + (inline ? ' (inline)' : ''));
if (!total) {
  console.log('Файлов пока нет — на странице останутся размеченные слоты с подсказками.');
}
