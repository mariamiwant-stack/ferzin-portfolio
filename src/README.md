# Портфолио ferzin · v2 («личное дело инженера»)

Исходники страницы и папка под будущие фото.

## Структура

```
portfolio-ferzin/
  index.html            разметка
  styles.css            стили (три темы: тёмная / светлая / ретро)
  app.js                логика: медиа-слоты, лайтбокс, консоль, GSAP-сцены, Three.js
  assets/
    media.js            манифест медиа (генерируется сканером)
    og-image.svg        картинка для соцсетей (для идеала положите рядом PNG 1200×630)
    media/              СЮДА ФОТО И СКАНЫ: umnik, whitebird, ble, mind, yookassa, advance, kamaz, certs
      README.md         таблица слотов и правила
  tools/
    media-scan.cjs      сканер папок media → assets/media.js
    lenis-entry.js      точка входа для сборки Lenis
  vendor/               GSAP-плагины, Lenis, Three.js (из D:\DesignWebStack)
```

## Как добавить фото

1. Положить файлы в `assets/media/<slug>/` (порядок — по имени: `01-...`, `02-...`).
2. Запустить `node tools/media-scan.cjs`.
3. Открыть `index.html` — слоты заполнятся картинками, лишние файлы уйдут в блок «ещё».
4. Подписи и alt — правятся в `index.html` в соответствующих `<figure data-slot="...">`.

## Сборка одной страницы (для шаринга)

```
multitool-node --skill websites site.cjs bundle portfolio-ferzin/index.html portfolio-ferzin.html
multitool-node --skill websites site.cjs check portfolio-ferzin.html
```

С фото внутри single-file сборки: сначала `node tools/media-scan.cjs --inline` (data:URL), потом бандл; после — вернуть обычный режим `node tools/media-scan.cjs`.

## Проверка

```
multitool-node --skill websites verify.cjs portfolio-ferzin.html --actions <сценарий.json>
```
