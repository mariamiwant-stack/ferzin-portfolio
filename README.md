# ferzin — портфолио vibe-кодера

Одностраничный сайт-портфолио: «личное дело инженера» — от слесаря и ЧПУ до робототехники и вайб-кода.
Тёмный техно-минимализм, три темы (тёмная / светлая / ретро), 3D-деталь на Three.js, живая консоль,
геймифицированный таймлайн «ПУТЬ: 5 СТАНЦИЙ» и PDF-резюме.

## Что где

```
index.html            готовая страница (всё внутри: CSS, JS, GSAP, Lenis, Three.js, фото) — её отдаёт Vercel
assets/og-image.svg   превью для соцсетей (meta og:image)
assets/ferzin-resume.pdf  резюме (копия для прямой ссылки)
src/                  исходники для правок (index.html, styles.css, app.js, path.js, path.css, vendor/, tools/, media)
```

Страница самодостаточна: один HTML, ноль внешних запросов, работает офлайн. `index.html` в корне —
это собранный бандл из `src/`.

## Как обновлять

Правки — в `src/` (см. `src/README.md`), затем пересборка:

```
multitool-node --skill websites site.cjs bundle src/index.html index.html
```

Фото кейсов лежат в `src/assets/media/<slug>/` и встроены в бандл как data:URL; после добавления фото:
`node src/tools/media-scan.cjs --inline` → пересборка.

## Контакты

- Telegram: [@ferzon_club](https://t.me/ferzon_club)
- Почта: f.ilyaspb@yandex.ru
- GitHub: [mariamiwant-stack](https://github.com/mariamiwant-stack)

Ставка: 1 500 ₽/час · объём и сроки — по задаче.
