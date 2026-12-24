#!/usr/bin/env node
'use strict';
/*
 * Сканер медиа для портфолио ferzin.
 *
 *   node tools/media-scan.cjs            — обычный режим: ссылки на файлы (для папки-версии)
 *   node tools/media-scan.cjs --inline   — data:URL внутри assets/media.js (для single-file сборки)
 *
 * Смотрит папки assets/media/<slug>/ и перезаписывает assets/media.js.
 * Порядок файлов — натуральная сортировка по имени (01-..., 02-..., 03-...).
 * Первые файлы группы заполняют слоты по порядку, остальные попадают в блок «ещё».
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

for (const g of groups) {
  const dir = path.join(mediaDir, g);
  if (!fs.existsSync(dir)) { data[g] = []; continue; }
  const files = fs.readdirSync(dir)
    .filter(f => exts.has(path.extname(f).toLowerCase()) && !f.startsWith('.'))
    .sort(nat);
  data[g] = files.map(f => {
    if (inline) {
      const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
      return { name: f, src: 'data:' + (MIME[path.extname(f).toLowerCase()] || 'image/jpeg') + ';base64,' + b64 };
    }
    return { name: f, src: 'assets/media/' + g + '/' + encodeURIComponent(f) };
  });
  total += files.length;
}

const header = '/* Сгенерировано tools/media-scan.cjs (' + (inline ? 'inline data:URL' : 'относительные пути') + '). Руками не править. */\n';
const body = 'window.FERZIN_MEDIA = ' + JSON.stringify(data, null, 2) + ';\n';
fs.writeFileSync(path.join(root, 'assets', 'media.js'), header + body, 'utf8');

for (const g of groups) {
  const n = data[g].length;
  console.log(String(g).padEnd(11) + ' ' + n + ' файл' + (n === 1 ? '' : n >= 2 && n <= 4 ? 'а' : 'ов'));
}
console.log('Всего файлов: ' + total + '. Записано: assets/media.js' + (inline ? ' (inline)' : ''));
if (!total) {
  console.log('Файлов пока нет — на странице останутся размеченные слоты с подсказками.');
}
