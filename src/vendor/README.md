# Вендорные библиотеки (собраны из D:\DesignWebStack)

Исходники на диске D не изменялись. Файлы скопированы/собраны локально, CDN не используется.

| Файл | Источник | Как получен |
|---|---|---|
| `gsap.min.js` | `D:\DesignWebStack\GSAP\dist` (GSAP 3.15.1) | копия |
| `ScrollTrigger.min.js` | там же | копия |
| `SplitText.min.js` | там же | копия |
| `Flip.min.js` | там же | копия |
| `DrawSVGPlugin.min.js` | там же | копия |
| `Observer.min.js` | там же | копия |
| `lenis.min.js` | `D:\DesignWebStack\lenis\packages\core\src` | esbuild → IIFE, глобал `Lenis` |
| `three.min.js` | `D:\DesignWebStack\three.js\build\three.module.js` (0.188.0) | esbuild → IIFE, глобал `THREE` |

Пересобрать Lenis и Three.js (если понадобится):

```
npx esbuild tools/lenis-entry.js --bundle --format=iife --minify --outfile=vendor/lenis.min.js
npx esbuild D:/DesignWebStack/three.js/build/three.module.js --bundle --format=iife --global-name=THREE --minify --outfile=vendor/three.min.js
```
