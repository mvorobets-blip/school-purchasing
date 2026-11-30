# Дизайн-система: шкільні закупівлі

- **Джерело:** AI-агент Claude Code (модель Claude Opus 5.5) за шаблоном `materials/DESIGN.template.md` з
  koldovsky/2026-quitcode-07-fullstack-hw і промптом кроку 2.2 walkthrough-dev; контраст пораховано скриптом
  (OKLCH → sRGB → WCAG 2.x) — промпт і таблиця в описі PR дизайн-системи.
- **Вхід від PM:** розділ «Вигляд і тон» у `requirements/product.md` (знімок 2026-10-23; у знімку 2026-10-27 «Продукт» змінив лише матрицю прав і глосарій — «Вигляд і тон» без змін).
- **Код:** токени — `src/app/globals.css`; компоненти — `src/components/ui/` (shadcn/ui); перевірка — `npm run check:design`

## 1. Огляд

Внутрішній інструмент школи: працівники подають заявки на закупівлю, схвалювачі відділів вирішують, адміністратор
налаштовує відділи й права. Користуються з комп'ютера й з телефона. Тон за PM — спокійний, діловий, уважний до людей:
без жартів, окликів і звинувачень у повідомленнях. Списки щільні (схвалювач бачить багато рядків без прокручування),
форми прості: одне поле на рядок, великі зони натискання. Уникаємо яскравих градієнтів, дрібного сірого тексту й
червоного для звичайних повідомлень.

## 2. Кольори

Семантичні токени з іменами shadcn/ui. Значення — OKLCH (частина — напівпрозорі, `/ N%`). У сторінках — лише утиліти з
колонки «Клас», ніколи hex, `bg-[#…]` чи сирі палітри (`zinc-500`, `bg-white`). Темна тема — атрибут
`<html data-theme="dark">`, без класу `.dark`: вибір людини (перемикач у шапці бічної панелі, cookie `theme`, сервер ставить
атрибут до першого малювання), а без вибору — системне налаштування (`prefers-color-scheme`, скрипт у `<head>`). Варіант
`dark:` компонентів shadcn/ui — за тим самим атрибутом (`@custom-variant dark`).

**Тло.** Світла тема — рівне світле тло. Темна — майже чорне `background` з ледь помітними **статичними** зорями й
слабким фіолетовим серпанком угорі (`body::before` у `globals.css`, 10 % прозорості). Без анімації, без яскравих
градієнтів (PM: «Що не годиться — яскраві градієнти»). Картки й бічна панель напівпрозорі — тло ледь просвічує.

| Токен | Для чого | Світла | Темна | Клас |
|---|---|---|---|---|
| `background` / `foreground` | тло сторінки й основний текст | `oklch(0.974 0.005 286)` / `oklch(0.255 0.034 279)` | `oklch(0.131 0.012 285)` / `oklch(0.963 0.007 286)` | `bg-background`, `text-foreground` |
| `card` / `card-foreground` | картки, таблиці (напівпрозорі) | `oklch(1 0 0 / 85%)` / як `foreground` | `oklch(1 0 0 / 2.5%)` / як `foreground` | `bg-card`, `text-card-foreground` |
| `popover` / `popover-foreground` | меню, діалоги, підказки (суцільні) | `oklch(1 0 0)` / як `foreground` | `oklch(0.173 0.019 284)` / як `foreground` | `bg-popover` |
| `primary` / `primary-foreground` | **основна дія** — суцільна індиго-кнопка, одна на екран | `oklch(0.499 0.181 284)` / `oklch(1 0 0)` | `oklch(0.547 0.193 286)` / `oklch(1 0 0)` | `bg-primary`, `text-primary-foreground` |
| `secondary`, `muted` / `muted-foreground` | приглушене тло; підписи, допоміжний текст | `oklch(0.954 0.008 286)` / `oklch(0.468 0.042 279)` | `oklch(0.201 0.02 284)` / `oklch(0.718 0.023 289)` | `bg-muted`, `text-muted-foreground` |
| `accent` / `accent-foreground` | **стан «ви тут»** (активний пункт меню) і тло декоративних іконок-чипів та аватарів; **не** стиль кнопок | `oklch(0.946 0.021 289)` / `oklch(0.499 0.181 284)` | `oklch(0.63 0.198 290 / 14%)` / `oklch(0.762 0.12 293)` | `bg-accent`, `text-accent-foreground` |
| `destructive` / `destructive-foreground` | лише «Відхилити», незворотні дії й помилки — теплий червоний | `oklch(0.516 0.167 28)` / `oklch(1 0 0)` | `oklch(0.744 0.124 28)` / `oklch(0.131 0.012 285)` | `text-destructive`, `border-destructive` |
| `border` | розділювачі, межі карток і таблиць | `oklch(0.916 0.016 286)` | `oklch(0.271 0.041 283)` | `border-border` |
| `input` | межа поля вводу й другорядної кнопки | `oklch(0.646 0.034 281)` | `oklch(0.528 0.044 285)` | `border-input` |
| `ring` | кільце фокусу | `oklch(0.499 0.181 284)` | `oklch(0.63 0.198 290)` | `ring-ring` |
| `sidebar` / `sidebar-foreground` | бічна панель (напівпрозора) | `oklch(0.989 0.003 286 / 80%)` / як `foreground` | `oklch(0.148 0.013 285 / 75%)` / як `foreground` | `bg-sidebar` |
| `sidebar-accent` / `-foreground`, `sidebar-primary`, `sidebar-border`, `sidebar-ring` | активний пункт панелі (тло + фіолетова смужка зліва), як `accent` / `primary` / `border` / `ring` | як `accent` / `primary` / `border` / `ring` | як `accent` / `primary` / `border` / `ring` | `bg-sidebar-accent`, `border-sidebar-primary` |
| `status-pending` / `-foreground` | «Очікує схвалення», «Немає схвалювача» — теплий жовтий | `oklch(0.93 0.07 85)` / `oklch(0.38 0.08 70)` | `oklch(0.809 0.138 85 / 16%)` / `oklch(0.877 0.098 87)` | `bg-status-pending`, `text-status-pending-foreground` |
| `status-approved` / `-foreground` | «Схвалено», «Налаштовано» — зелений | `oklch(0.93 0.06 150)` / `oklch(0.36 0.09 150)` | `oklch(0.687 0.166 147 / 16%)` / `oklch(0.849 0.1 149)` | `bg-status-approved`, `text-status-approved-foreground` |
| `status-rejected` / `-foreground` | «Відхилено» — червоний | `oklch(0.93 0.04 25)` / `oklch(0.42 0.15 27)` | `oklch(0.667 0.184 28 / 16%)` / `oklch(0.809 0.091 26)` | `bg-status-rejected`, `text-status-rejected-foreground` |
| `status-partial` / `-foreground` | «Частково схвалено» — індиго (зріз 3) | `oklch(0.93 0.05 280)` / `oklch(0.42 0.15 280)` | `oklch(0.62 0.17 280 / 16%)` / `oklch(0.84 0.08 282)` | `bg-status-partial`, `text-status-partial-foreground` |
| `status-returned` / `-foreground` | «Повернено на доопрацювання» — бурштиновий (зріз 3) | `oklch(0.93 0.07 65)` / `oklch(0.42 0.11 50)` | `oklch(0.76 0.14 65 / 16%)` / `oklch(0.86 0.1 68)` | `bg-status-returned`, `text-status-returned-foreground` |

### Контраст

Пораховано за WCAG 2.x (OKLCH → sRGB → відносна яскравість); напівпрозорі токени — після змішування з тлом під ними
(`card` — з `background`, `accent` — з `card`). Текст ≥ 4.5:1, межі полів, кнопок і фокус ≥ 3:1.

| Пара | Світла | Темна | Норма |
|---|---|---|---|
| `foreground` на `background` | 14.7 | 18.0 | ≥ 4.5 |
| `foreground` на `card` | 15.7 | 17.3 | ≥ 4.5 |
| `muted-foreground` на `background` | 6.4 | 8.0 | ≥ 4.5 |
| `muted-foreground` на `card` | 6.9 | 7.7 | ≥ 4.5 |
| `muted-foreground` на `muted` | 6.1 | 7.2 | ≥ 4.5 |
| `primary-foreground` на `primary` (основна кнопка) | 6.5 | 5.3 | ≥ 4.5 |
| `accent-foreground` на `accent` (активний пункт) | 5.5 | 7.6 | ≥ 4.5 |
| `sidebar-foreground` на `sidebar` | 15.2 | 17.8 | ≥ 4.5 |
| `sidebar-accent-foreground` на `sidebar-accent` | 5.5 | 7.9 | ≥ 4.5 |
| `destructive` на `card` (текст і межа кнопки «Відхилити») | 6.0 | 8.1 | ≥ 4.5 |
| `status-pending-foreground` на `status-pending` | 8.3 | 9.9 | ≥ 4.5 |
| `status-approved-foreground` на `status-approved` | 8.7 | 10.1 | ≥ 4.5 |
| `status-rejected-foreground` на `status-rejected` | 7.3 | 8.6 | ≥ 4.5 |
| `status-partial-foreground` на `status-partial` | 7.2 | 9.8 | ≥ 4.5 |
| `status-returned-foreground` на `status-returned` | 6.9 | 9.7 | ≥ 4.5 |
| `input` на `card` (поле, другорядна кнопка) | 3.3 | 3.6 | ≥ 3 |
| `ring` на `background` (кільце фокусу, повна непрозорість `ring-ring`) | 6.0 | 5.3 | ≥ 3 |

`muted-foreground` навмисно темніший (світла) / світліший (темна) за типовий shadcn — PM: «дрібний сірий текст не
годиться»: ≥ 6.1:1 на будь-якому тлі.

## 3. Типографіка

Шрифт — Onest через `next/font` (`--font-onest` → `--font-sans`, кирилиця й латиниця), моно — Geist Mono для номерів заявок (`PUR-1042`). Мінімальний
розмір тексту — `text-sm` (14 px); винятки — `text-xs` у `Badge`, лічильнику бічної панелі (`SidebarMenuBadge`) та ініціалах аватара, 13 px — підписи розділів
бічної панелі (великими літерами, `sidebar-foreground`, не сірі). Суми, кількості й номери — `tabular-nums`. Мова
інтерфейсу — англійська (вимога ValiaBihun/2026-quitcode-dream-team#49, у зрізі WS7 — відповідь PM на
ValiaBihun/2026-quitcode-dream-team#56): терміни й повідомлення з таблиці PM — дослівно (один термін — один переклад); інші
тексти (підказки, підписи розділів, кроки на сторінці входу) — англійською в тоні PM, перелік — в описі PR; повідомлення — у `src/lib/org/messages.ts`; дані, які
ввели люди (назви відділів, причини), — без перекладу. Перевірка — тест AC-LANG-01 (`tests/lang/ui-language.test.ts`).

| Роль | Клас | Де |
|---|---|---|
| Заголовок сторінки | `text-2xl font-semibold` | один `h1` на сторінку |
| Заголовок розділу | `text-lg font-medium` | `h2` розділів і `CardTitle` |
| Основний текст | `text-sm` (у формах — `text-base` на телефоні) | абзаци, клітинки таблиць |
| Підпис, допоміжний текст | `text-sm text-muted-foreground` | підписи полів, порожні стани |
| Номер заявки | `font-mono tabular-nums` | списки й сторінка заявки |

## 4. Відступи й радіуси

- Ширина контенту: `max-w-2xl` для форм і профілю, `max-w-4xl` для списків і таблиць; поля сторінки `px-4 sm:px-6`,
  верх `py-8 sm:py-12`.
- Між розділами сторінки — `gap-6`; між полями форми — `gap-4`; між підписом і полем — `gap-2`.
- Рядки таблиць щільні (PM: «багато рядків без прокручування»): типова висота `Table` shadcn, без додаткових `py-*`.
- Зона натискання на телефоні ≥ 40 px: `Button`, `Input` і `Select` розміру `default` — `h-10` на телефоні й `h-9` від `sm`;
  кнопка-іконка — `size-10` / `size-9`. Основну кнопку форми на телефоні ставимо `w-full sm:w-auto`.
- Радіус `--radius: 0.5rem`; похідні `rounded-sm|md|lg|xl` з `@theme inline`. Інших радіусів не вигадуємо.

## 5. Компоненти й варіанти

Лише з `@/components/ui`. Нові компоненти — `npx shadcn@latest add <назва>`.

| Компонент | Варіанти | Правило |
|---|---|---|
| `Button` | `default`, `outline`, `destructive`, `ghost` | **Одна система кнопок на всіх сторінках:** `default` — основна дія, суцільна індиго, **одна на екран** («Створити відділ», «Додати заявника», «Подати», «Схвалити», «Увійти»); `outline` — усі інші дії (нейтральна, межа `input`: «Ще дії», «Скасувати», «Додати рядок»); `destructive` — лише незворотні («Відхилити»): червона межа й текст без заливки; `ghost` — дрібні дії в рядку (⋯, ⓘ) і «← Назад» над заголовком (`BackLink`). М'яке фіолетове тло (`accent`) — **не** кнопка, а стан «ви тут» (активний пункт меню). `secondary` і `link` не використовуємо |
| `Input` + `Label` | — | у кожного поля `Label` з `htmlFor`; placeholder — не замість підпису. Кількість і ціна — `type="number"` без `min` і цілого `step` (інакше браузер блокує значення власною підказкою), «-», «+» і «e» не набрати з клавіатури; вставлене не переписуємо — межі (кількість — ціле від 1, ціна від 0; припущення PM у вимозі 64) перевіряє база, людина бачить «Quantity: a whole number from 1» / «Price: a number from 0» (таблиця PM, вимога 49), поле позначено. Текст — `maxLength`: назва й мета рядка 200, причина відхилення 500, назва відділу 100 (технічні межі, ті самі `check` у базі); довший текст у прямому виклику дії —
`Alert` «Name and purpose can be up to 200 characters» / «The reason can be up to 500 characters» (власний текст, PM тексту не задавав) |
| `Select` | — | вибір відділу, типу, працівника; з `Label`; у діалогах дій (`Dialog`) |
| `Card` | — | групує форму чи розділ сторінки (`CardHeader` + `CardTitle` + `CardContent`) |
| `Table` | — | списки відділів, заявників, заявок; заголовок кожного стовпця, зокрема «Дії». Списки заявок — сторінками по 50 (`Pagination`: «Showing 51–100 of 120», `outline` «Previous / Next», `?page=N`). Рядок, що веде на сторінку, клікабельний **увесь** (`RowLink` + `CLICKABLE_ROW` з `src/components/portal/row-link.tsx`: одне посилання, розтягнуте на рядок; фокус — рамка `ring-ring`); кнопки в рядку (`ROW_ACTIONS`) — над ним |
| `Badge` | `secondary` + класи статусу | статус заявки й «Немає схвалювача»: завжди з текстом, колір — `bg-status-*` |
| `Dialog` | — | дія з вибором (додати заявника, призначити схвалювача); підтвердження незворотної дії («Відхилити») |
| `Switch` | — | увімк./вимк. налаштування в рядку таблиці (схвалювач, автосхвалення); зберігається одразу, з `aria-label` |
| `DropdownMenu` | `destructive` для незворотного пункту | рідкісні дії: «Ще дії» біля заголовка, меню рядка «⋯», меню користувача в бічній панелі |
| `Popover` (`InfoTip`) | — | пояснення до заголовка сторінки чи картки — кнопка-іконка «i» (`ghost`) поруч із заголовком; відкривається наведенням і натисканням (телефон), текст прив'язано через `aria-describedby`; не для обов'язкової інформації (помилки, статуси — завжди видно). `Tooltip` — лише підписи іконок у згорнутій бічній панелі |
| `Alert` | `default`, `destructive` | `default` — успіх і нейтральна відмова («Недостатньо прав»); `destructive` — помилка введення чи дії, текст дослівно з AC |

### Каркас порталу

- **Тема:** у шапці бічної панелі — `ghost`-кнопка-іконка `ThemeToggle` (`src/components/portal/theme-toggle.tsx`): у темній
  темі сонце («Switch to light theme»), у світлій — місяць; вибір пам'ятає cookie на рік. Поза AC PM — дизайн-робота.
- **Бічна панель** (`Sidebar collapsible="icon"`): розділи — заголовки, що згортаються; сторінки — пункти з іконкою на
  тонкій лінії; активна — тло `sidebar-accent` і фіолетова смужка зліва. Згорнута — тонка смуга з іконками й підказками;
  на телефоні — висувна панель. Внизу — аватар з меню користувача («Мій профіль», «Вийти»).
- **Верхня смуга** — лише на телефоні (на комп'ютері її заміняє бічна панель): кнопка меню, назва й ім'я користувача,
  без ролі. Пошуку немає, доки він не працює.
- **Роль** показуємо в двох місцях — «My profile» і головна (AC-LANG-08). У профілі — список праворуч від імені за
  розділювачем (на телефоні — під ім'ям): «Role» — англійський підпис (`Badge`), «Role ID» — незмінний ідентифікатор
  `approver` (`font-mono` на `bg-muted`); на головній під привітанням — підпис і той самий ідентифікатор поруч. У бічній панелі й верхній смузі — лише ім'я й email.
- **Списки заявок у бічній панелі** (розділ «Requests»): «My requests» — усім; схвалювачам (зокрема адміністратору-схвалювачу)
  ще «Awaiting decision» (подані на рішення, крім власних) і «Department requests» (усі заявки відділів, які людина схвалює,
  у будь-якому статусі, зокрема власні; матриця прав, рядок «Бачити заявки»). Сторінка заявки підсвічує той список, з якого
  її відкрили: `?from=approvals` — «Awaiting decision», `?from=department` — «Department requests», інакше — «My requests»
  (`src/components/portal/sidebar-active.ts`). Після рішення на такій сторінці — назад до того самого списку з повідомленням.
- **Вкладки-фільтри за статусом** («Department requests»): ряд посилань над таблицею — «All» і п'ять статусів (тексти —
  `STATUS_LABEL`), біля кожної кількість `tabular-nums` `text-muted-foreground`; `Button` `ghost` `sm`, активна — стан
  «ви тут» (`bg-accent text-accent-foreground`, `aria-current="page"`), як пункт бічної панелі. Фільтр — `?status=…`,
  пагінація його зберігає; на телефоні вкладки переносяться (`flex-wrap`). Це рішення вигляду, не вимога PM.
- **Назад:** над `h1` — `BackLink` (`src/components/portal/back-link.tsx`): кнопка `ghost` зі стрілкою «← My requests»,
  «← Awaiting decision», «← Department requests», «← All departments».
- **Заголовок сторінки:** `h1` + за потреби ⓘ-пояснення; основна дія сторінки — праворуч від заголовка; рідкісні дії —
  у меню «Ще дії»; дії з вибором — у `Dialog`.
- **Головна** показує лише справжні дані, які RLS уже віддає користувачу; без сум і номерів заявок (поза зрізом).
  Будівельні блоки — `src/components/portal/dashboard.tsx`:
  - картки-числа (`StatLink`): іконка-чип статусу (`bg-status-*`) або декоративна (`bg-accent`), число `tabular-nums`;
    з посиланням — уся картка клікабельна з `ring-ring` на фокусі; на телефоні картки статусів — по дві в ряд, від `sm` — по три, від `lg` — п'ять («Awaiting approval», «Approved», «Partially approved», «Returned for revision», «Rejected»);
  - рядок заявки (`RequestRow`): перша позиція «Папір А4 + 2 more», відділ · тип · дата («25.10.2026» — формат першого зрізу, вимога 49; час America/New_York — припущення PM),
    `StatusBadge`; у відхиленої — причина під рядком (межа `border-border`, текст `muted-foreground`);
  - посилання розділу («All my requests», «Profile») — текст `text-accent-foreground`, без стрілок; зона натискання
    `min-h-10`, фокус `ring-ring`.
  - За роллю: працівник — «New purchase» (основна), три статуси й останні заявки; схвалювач (зокрема адміністратор-схвалювач) — картка
    «N requests awaiting your decision» з основною «Review requests» («New purchase» — `outline`);
    адміністратор — заявки школи, відділи й «Needs attention»; без відділів — лише повідомлення PM, без кнопки.
  - Лічильник біля «Awaiting decision» у бічній панелі — `SidebarMenuBadge` з `bg-status-pending`; для читача екрана
    — текст «, N waiting» у пункті.

## 6. Стани

| Стан | Як виглядає | Приклад тексту |
|---|---|---|
| Порожній список | `text-sm text-muted-foreground`, без таблиці | «No departments yet.», «No requests awaiting your decision» |
| Помилка дії | `Alert variant="destructive"` над формою; введене лишається у формі (керовані поля); повідомлення зникає, щойно людина щось змінила, а червоні рамки (`aria-invalid`) лишаються на полях, які ще порожні чи неможливі | «A department with this name already exists», «Add at least one line», «Fill in all line fields» |
| Відмова в доступі | `ForbiddenCard` (`src/components/portal/forbidden-card.tsx`): картка по центру, іконка замка на `bg-accent`, нейтральна (не червона), без даних; коротке пояснення правила й одна кнопка `outline` «← Back to …» | «Not enough permissions» + «You can open your own requests and requests of departments you approve.» |
| Помилка завантаження | `Alert variant="destructive"` замість таблиці, не «порожньо» | «Could not load departments. Refresh the page.» |
| Завантаження | кнопка `disabled`, дія в тривалій формі | «Signing in…», «Submitting…», «Approving…», «Rejecting…» |
| Успіх | `Alert` (default) над розділом | «Purchase submitted», «The employee was added to the department as a requester.» |
| Вимкнена дія | `disabled` + пояснення поруч `text-muted-foreground` | — |
| Поява (лише вхід) | один раз при завантаженні: картка й поля піднімаються по черзі (`animate-rise` + `[animation-delay:…]`), логотип — `animate-pop`, галочка останнього кроку малюється (`animate-draw`); ~1 с, без циклів; тло статичне; з «Reduce motion» — `motion-reduce:animate-none` | Сторінка входу: ліворуч (від `md`) — логотип, «School Purchasing» і три кроки на м'якому `from-accent to-transparent`; праворуч — форма; на телефоні — лише форма з логотипом |

## 7. Доступність — мінімум

- `Label` у кожного поля; помилка поля пов'язана з полем (`aria-describedby`).
- Видимий фокус: `ring` на кожному інтерактивному елементі (дають компоненти shadcn); Tab проходить форму по порядку.
- Контраст — таблиця в розділі 2.
- Статус ніколи не лише кольором — поруч завжди текст.
- Повідомлення — `role="alert"` (помилка, відмова) або `role="status"` (успіх); `Alert` уже має `role="alert"`.
- Спершу семантичний HTML (`<button>`, `<table>`, `<label>`); `aria-*` — там, де HTML бракує.

## 8. Do / Don't

| ✅ Робимо | ❌ Не робимо |
|---|---|
| `bg-primary text-primary-foreground` | `bg-zinc-900 text-white`, `bg-[#0f6b6e]`, `style={{ color: "#…" }}` |
| компонент `Button` з потрібним варіантом | власний `<button className="…">` у сторінці |
| «Not enough permissions» — нейтральна `ForbiddenCard` | червоний текст для відмови в доступі |
| `destructive` лише для «Відхилити» й помилок | червоний для звичайних повідомлень і підказок |
| статус — `Badge` з текстом і `bg-status-*` | крапка чи колір рядка без тексту |
| новий токен через розділ 9; м'який перехід з токена в прозорість (`from-accent to-transparent`) — лише ліва частина сторінки входу | новий колір «лише для цієї сторінки», яскраві градієнти (PM, `requirements/product.md`) |

## 9. Як додати токен

1. Опишіть токен у таблиці розділу 2: для чого, значення в обох темах, контраст.
2. `src/app/globals.css`: `--<назва>` у `:root` і в `@media (prefers-color-scheme: dark)`.
3. `--color-<назва>: var(--<назва>);` у `@theme inline` → з'являються класи `bg-<назва>`, `text-<назва>`, `border-<назва>`.
4. `npm run check:design` і знімок сторінки у світлій і темній темі.

## 10. Перевірка

- `npm run check:design` — жодного hex, довільного кольору, сирої палітри чи кольору в inline style поза
  `src/components/ui` і `globals.css`. CI: `.github/workflows/architecture.yml`, job «Дизайн-система: лише токени».
- Виняток — коментар `design-ok: <причина>` у тому самому рядку; кожен виняток — з реальною причиною.
- Візуально: знімки ключових сторінок у світлій і темній темі (`docs/img/ws7-*`), Tab по формі, контраст.
