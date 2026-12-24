#!/usr/bin/env node
'use strict';
/*
 * Встраивает assets/ferzin-resume.pdf в assets/resume-data.js как data:URL,
 * чтобы кнопка «Скачать резюме PDF» работала и в одиночном HTML-файле офлайн.
 *   node tools/resume-embed.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pdfPath = path.join(root, 'assets', 'ferzin-resume.pdf');
const outPath = path.join(root, 'assets', 'resume-data.js');

if (!fs.existsSync(pdfPath)) {
  console.error('Нет файла assets/ferzin-resume.pdf — сначала соберите резюме.');
  process.exit(1);
}
const b64 = fs.readFileSync(pdfPath).toString('base64');
const js = '/* Сгенерировано tools/resume-embed.cjs из assets/ferzin-resume.pdf. Руками не править. */\n' +
  'window.FERZIN_RESUME_PDF = "data:application/pdf;base64,' + b64 + '";\n';
fs.writeFileSync(outPath, js, 'utf8');
console.log('assets/resume-data.js: ' + Math.round(js.length / 1024) + ' КБ (pdf ' + Math.round(fs.statSync(pdfPath).size / 1024) + ' КБ)');
