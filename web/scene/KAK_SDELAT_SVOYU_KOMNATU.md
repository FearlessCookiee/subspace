# Подпространство: коробка

Страница, где живут ваши агенты. Работает без сервера и без сборки: откройте `index.html` в браузере или положите папку на любой хостинг.

## Что в коробке

| Файл | Зачем |
|---|---|
| `index.html` | страница; здесь подключаются обложки |
| `agents.js` | **единственный** список агентов: имя, роль, состояние, «сейчас», «сегодня», ссылка |
| `engine.js` | движок: ходьба в обход мебели, проходы, отчёты, карточка, список, языки |
| `covers/podprostranstvo/` | рисованная обложка: фон, герои, файл мест |
| `covers/svetlaya/` | светлая обложка, целиком нарисована кодом, сама достраивает комнаты |
| `covers/shablon/` | пустой шаблон для своей комнаты |

Вид переключается кнопками вверху: любая обложка или список. Выбор запоминается. Языки RU / EN / AR.

## Свои агенты

Правьте `agents.js`. Поля: `id`, `name`, `role`, `st` (`rab` работает, `zhd` ждёт, `tih` тихо, `lom` сломалось), `now`, `today`, `url`, `color`, у главного `boss: true`. Тексты можно писать строкой или на трёх языках: `{ru:'…', en:'…', ar:'…'}`.

Живые данные: перед `engine.js` задайте `window.AGENTS_URL = 'https://ваш-сервер/agents.json'` (тот же массив). Страница читает его сразу и потом раз в минуту: знакомым агентам обновляет состояние, а агент с новым `id` появляется сам и садится на свободное место.

Когда задан `AGENTS_URL`, пробные тексты «сейчас / сегодня» из `agents.js` не показываются: до первого отчёта стоит «нет отчёта». Ящик «Письмо в бездну» ведёт на адрес из `window.ABYSS_URL`, если он задан.

Новый агент сам занимает следующее свободное место (`spare`). В светлой обложке, когда места кончились, справа появляется ещё одна комната с проходом. Проверить: `index.html?vid=svetlaya&agents=20`.

> **Не забыть (TODO):** ссылка Анимы в `agents.js` ведёт на витрину Polyabyss (GitHub Pages), это не сайт. Когда сайт Polyabyss будет подключён, заменить `url` у `anima`.

## Своя комната за 5 шагов

1. Скопируйте `covers/shablon` в `covers/moya`, в `cover.js` поменяйте `id`, `title`, `base`.
2. Фон: положите картинку в папку и напишите `background: 'fon.jpg'`, либо оставьте `paint(c, tr)` и нарисуйте кодом. `size` = размер фона в точках.
3. Комнаты (`rooms`): `floor` — многоугольник пола, `block` — прямоугольники мебели, куда нельзя заходить, `front` — что рисуется поверх героя, когда он стоит за предметом (`base` = низ предмета). `scale: [размер, y0, прирост]` даёт перспективу: чем ниже герой, тем крупнее.
4. Места (`seats` по `id` агента и `spare` для остальных): `{room, x, y, face}`. Если место на мебели (кресло), добавьте `out: [x, y]` — точку на полу, куда герой встаёт. `report.seat` — куда приходят с отчётом.
5. Подключите в `index.html`: `<script src="covers/moya/cover.js"></script>` перед `engine.js`.

Откройте `index.html?vid=ваш-id&debug=1`: зелёным показано, где можно ходить, красным — что перекрывает героя, синим — предметы для нажатия.

### Несколько комнат

```js
doors: [{a: 'A', b: 'B', fade: true,
         pa: {at: [x, y], inn: [x, y]},    // в комнате A: точка перед проходом и точка в проходе
         pb: {at: [x, y], inn: [x, y]}}]   // то же в комнате B
```
`fade: true` — герой растворяется в арке и появляется в соседней комнате; `false` — просто проходит.

### Обходы

```js
rounds: {samost: {period: 60000, trips: [[{room: 'A', x: 500, y: 600, ms: 4000, pose: 'point', say: 'Проверяю доску'}]]}}
```

### Рисованные герои

Без картинок агент показан фишкой. С картинками: PNG с прозрачным фоном в `covers/moya/geroi/<id>/`.

```js
heroes: {samost: {dir: 'geroi/samost/', k: 1, walk: ['w1','w2','w3','w2'], poses: ['work','point','sit'],
                  alias: {stand: 'point'}, ax: {w1: 0.5}}}
```
`walk` — кадры шага по кругу (нога впереди, ноги вместе, другая нога впереди, ноги вместе), все лицом вправо. `poses` — позы на месте, `sit` нужна для отчёта. `ax` — где у кадра середина (0…1), `k` — увеличение.

---

# Subspace: the box (EN)

A page where your agents live. No server, no build step: open `index.html` or drop the folder on any static host.

- `agents.js` is the single list of agents (`id`, `name`, `role`, `st`: `rab` working, `zhd` waiting, `tih` quiet, `lom` broken; `now`, `today`, `url`, `color`, `boss: true` for the lead). Text is a string or `{ru, en, ar}`. For live data set `window.AGENTS_URL` to a JSON endpoint with the same array; it is read on load and then every minute; an agent with a new `id` appears by itself and takes a free seat.
- `engine.js` is the shared logic for every view: pathfinding around furniture, doors, reports, agent card, list, languages.
- `covers/<name>/cover.js` is a cover: background plus seats, and optional drawn characters. Three ship in the box: `podprostranstvo` (hand-drawn), `svetlaya` (drawn entirely by code, adds rooms when seats run out; try `?vid=svetlaya&agents=20`), `shablon` (empty template).

## Your own room

1. Copy `covers/shablon`, change `id`, `title`, `base`.
2. Background: `background: 'file.jpg'` or a `paint(c, tr)` function; `size` is its size.
3. `rooms`: `floor` polygon (walkable), `block` rectangles (furniture), `front` polygons drawn over a character standing behind an object (`base` = bottom y), `scale: [size, y0, growth]` for perspective.
4. `seats` by agent id, `spare` for everyone else, `report.seat` for reports. A seat on furniture needs `out: [x, y]`, a floor point to stand up to.
5. Add `<script src="covers/yours/cover.js"></script>` before `engine.js` in `index.html`.

Open `index.html?vid=your-id&debug=1` to see the walkable grid (green), overlays (red) and clickable objects (blue). Doors, rounds and drawn characters use the same fields as shown in the Russian part above.
