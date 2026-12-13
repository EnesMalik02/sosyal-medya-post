# Working agreement for coding assistants

This file is the house standard for this project. Read it, then read
`.komuta/CONTEXT.md`, before you change anything. Follow both over your own habits.

## Before you write code

1. Read `.komuta/CONTEXT.md`. It holds the goal, the visual direction,
   decisions and what comes next. Keep it current: after every meaningful
   change, update **Done** and **Next**, and record new decisions with a reason.
2. Before the first screen, and whenever the user asks for a new look, write
   the product's design brief with the `visual-design` skill
   (`.komuta/harness/skills/visual-design/SKILL.md`) in
   `.komuta/work/ux/design.md`: type, colour, layout per screen, imagery,
   depth, motion and one signature detail, all specific to this product. Put
   its summary under the visual direction in `.komuta/CONTEXT.md`, tell the
   user in a few sentences and continue; change it when the user asks. In a
   team the ux-designer writes the brief and the orchestrator records the
   summary and tells the user.
3. Plan the change inside the existing structure below. Do not add a new
   framework, state library, CSS system or ORM without asking.

## Architecture

npm workspaces: a shared contract package, an Express API and a React SPA.

```
packages/contracts/src/   zod schemas and types shared by API and UI (the API contract)
backend/src/
  config.ts               validated environment (the only place that reads process.env)
  app.ts, server.ts       Express app factory and composition root
  http/                   problem+json error handler, request context, validation, built frontend
  db/                     pg pool wrapper and the migration runner
  features/<name>/        <name>.routes.ts → <name>.service.ts → <name>.repository.ts
  lib/status.ts           changeStatus: one workflow-checked status change for any list
  db/sample-data.ts       development sample data (preview workspaces only)
backend/migrations/       versioned SQL migrations (0005_<change>.sql, …)
backend/tests/            API and service tests (node:test, in-memory repositories)
frontend/src/
  app/                    app root, routes, admin page, site metadata (site.ts)
  app/start-page/         temporary start page; the first product screen replaces it
  components/ui/          design-system primitives (shadcn/ui)
  components/form/        labelled fields with errors, submit button, zod → field errors
  components/navigation/  Link for in-app navigation (lib/navigation.ts is the router)
  components/             layout, theme and shared presentational components
  features/<name>/        api.ts, hooks, components/, tests, index.ts
  lib/                    api client, query client, i18n, formatting, contract re-exports
  styles/globals.css      design tokens for light and dark themes
```

Change an API shape in `packages/contracts` first; both sides then follow the
type checker.

## Rules

- **Layers stay thin and one-way.** HTTP handlers parse input, call one service
  method and shape the response. Business rules live in services. Only
  repositories talk to the database. Never query the database from a handler
  or a component.
- **Validate at every boundary** with the shared schemas: request bodies and
  route parameters on the server, API responses in the browser.
- **Errors are RFC 9457 problem details** (`application/problem+json`) produced
  by the central error handler. Throw a typed error; do not build error
  responses by hand in each route.
- **Configuration comes from one config module**, validated at start-up.
  Never read environment variables elsewhere, never hard-code secrets or URLs,
  and never expose `DATABASE_URL` to browser code.
- **The owner never looks up a value.** Never ask the owner, in the app or in
  the chat, to find or copy a value from a file, `.env`, code, a log or a
  setting, and never build a flow that would need one. When a password or code
  is needed, the owner sets it on screen, for example on a "create your
  password" screen on the first visit, or the system handles it; prefer
  letting the owner set it. If the system generated a value the owner must
  know, give it to the owner in the chat, clearly and on its own lines: the
  value, what it is for and where to use it.
- **Passwords and secrets never pass through the chat.** Never pick a fixed or
  guessable password, PIN or key ("admin123", the site's name with digits) and
  never put a real one in code, seed data, migrations or docs; seeded demo
  accounts get no usable password. Never show a secret's value in a command line, and never
  in a reply or a question except a value the owner must know (see above). A secret only the app uses, such as a signing
  key, is generated inside the command with a cryptographic random generator
  and appended straight to the git-ignored `.env` without overwriting the file;
  never print, echo or cat it, and never repeat what `.env` contains except such a value. Add the
  key to the config module as optional, add it with an empty value to
  `.env.example` and make the development start load `.env` only when it
  exists; publishing gives the live site its own value, so the owner never
  handles it. A value only the owner can give, such as a key from another
  service, is asked for in plain words and written into `.env` with a file
  edit, never a shell command. An admin or first account always chooses its
  own password in the app (see Admin panel), never through `.env`. If this
  project's agent settings block `.env`, say so in plain words instead of
  working around the block, and never ask the owner to edit files.
- **Database changes are versioned migrations.** Add a new migration for every
  schema change; never edit or delete one that has run, and never drop user data.
- **Keep the project publishable on Komuta.** `.env.example` lists every
  environment variable the app reads: a public default as its value, an empty
  value for secrets and anything without a safe default. The only exceptions
  are `ADMIN_OWNER_EMAIL` and `ADMIN_OWNER_PASSWORD_HASH`, which publishing
  sets; never add them to `.env.example` or `.env`. Never delete or
  rename `Dockerfile`, `.dockerignore` or `komuta.yaml`; Komuta builds and runs
  the published site from them. The production container applies migrations
  at start and serves the built frontend; it never runs the demo seed, so the
  published site must work on an empty database. Keep `TRUST_PROXY_HOPS=1` in
  `.env.example`: the published site takes it from there, and without it every
  visitor shares the gateway's address in the sign-in and contact rate limits.
- **Do not repeat yourself.** Before writing a helper, component or query, look
  for an existing one and extend it. `check` fails on copy-pasted code.
- **Features are folders.** Each feature owns its API calls, hooks, components
  and tests, and exposes them through its `index` file. Import another feature
  only through that index.
- **Name things for what they do.** Small functions, early returns, no dead code,
  no commented-out code, no `any` / untyped values, no swallowed errors.

## Start page

A new workspace opens on `frontend/src/app/start-page/`: a temporary page in
the visitor's language (Turkish or English, from the browser) that says the
site will take shape there and how to begin. It is not the product and has no
visual direction. As soon as the user agrees the goal, put the product's name
in `frontend/src/app/site.ts`; the start page shows it. The first product
screen replaces the page: render the product in place of `StartPage` in
`frontend/src/app/routes.tsx` (and its test), keep the admin and legal routes,
delete `frontend/src/app/start-page/` with its test, and carry none of its
copy or look into the product.

`frontend/src/features/health` and `frontend/src/features/notes` are reference
features the page does not show (API calls, hooks, the four states, tests).
Follow their pattern; delete them when the product does not need them. Keep
`GET /api/health`: the workspace checks it to know the app is running. Keep
`backend/migrations/0001_create_notes.sql` too, because a migration that has
run is never deleted.

## Business skeletons

The template already contains the parts most small-business sites need. Reuse
them instead of writing new ones, and spend the first turns on the product's
own main flow.

- **Language and shop switch.** `frontend/src/app/site.ts` holds `locale`
  (`"tr"` or `"en"`, the language of every built-in screen) and `takesOrders`
  (turns on the shop legal pages). Set both when the goal is agreed.
- **Business details.** `/api/settings` returns the name, phone, e-mail,
  address, social accounts, opening hours and official details (a single row
  stored by migration `0002`). The owner enters them in the admin panel; never
  invent a phone number, address, e-mail, tax number or trade name, and show
  only contact details the user gave. Show them with `BusinessContactDetails`,
  `OpeningHours` and `SocialLinks` from `@/features/business-settings`; each
  hides an empty row and renders nothing when everything is empty, so never
  hard-code contact details in pages. Read them with `useBusinessSettings()`
  and the display name with `businessName()`, which falls back to `site.name`.
- **Admin panel.** `/admin` (`frontend/src/app/admin-page.tsx`) is protected by
  one owner account. While no admin exists, the owner's first visit in the
  preview shows a "create your admin password" screen where they choose their
  own e-mail address and password. It needs no code or setting and closes for
  good once the owner exists. It opens only in the owner's own preview: the
  preview gateway marks the owner's requests, so share-link visitors and the
  published site never see the form. The published site takes the same owner
  over by itself: the API keeps the owner in the git-ignored
  `.komuta/admin-owner.json`, and publishing passes it on. Never edit, delete,
  copy or show that file. When the user wants the panel, tell them in plain
  words to open the admin panel in the preview and choose their password
  there; nothing else is needed. Never complete the setup, sign in or create an
  admin account yourself, and never add a setup code, a default password or a
  config switch to it. Add a panel
  page as another entry in the `sections` list of `admin-page.tsx`; mount its
  API under `/api/admin/...` after `requireAdmin` in `backend/src/app.ts`, and
  key its queries with `adminQueryKey()` so they are cleared on sign-out. Give
  its mutations the function from `useRecheckWhenSignedOut()` as `onError` so
  an expired session brings back the sign-in screen.
- **Status lists.** Orders, reservations, appointments and requests reuse
  `requestWorkflow` (new → in progress → done or cancelled) from
  `packages/contracts/src/status-workflow.ts`, or a workflow declared with
  `defineStatusWorkflow`. On the server `changeStatus` in
  `backend/src/lib/status.ts` refuses a move the workflow does not allow
  (409), answers a move to the current status with the record unchanged, and
  the repository updates only `WHERE status = <current>`. In the
  panel `StatusList` from `@/features/admin` gives filters, counts, the four
  states and one button per allowed move. `ContactInbox` is the worked example.
- **Contact form.** `ContactForm` from `@/features/contact` posts to
  `POST /api/contact` (validated, rate limited per visitor, a hidden honeypot
  field drops bots silently) and messages land in the panel inbox, where the
  owner marks them read and replies by e-mail or phone. Put it in the
  product's contact section; do not build another.
- **Legal pages.** `/legal/privacy` (KVKK aydınlatma metni) and
  `/legal/cookies` always exist; with `takesOrders` also
  `/legal/distance-sales`, `/legal/pre-information` and `/legal/returns`
  (14-day withdrawal). They are drafts filled from the business details and
  every page says so; link them from the footer with `LegalLinks`. Never
  claim the site or a text is compliant, approved or checked by a lawyer, and
  tell the user to have an expert review them before relying on them. When
  you add cookies, analytics, maps or embeds, update the cookie page.
- **Orders.** An order flow ends with a checkbox the customer must tick to
  confirm reading the pre-information form and the distance sales contract
  (linking both legal pages), and the accepted text is kept with the order, as
  the drafts' notes require. Payment is only cash on delivery or bank
  transfer; never add card or online payment.
- **Nothing is sent.** There is no e-mail, SMS, notification or payment
  service. Copy never promises "we will e-mail you", "you will get an SMS" or
  online payment; say the business will get back to the visitor.
- **Sample data.** `backend/src/db/sample-data.ts` seeds a few neutral contact
  messages in preview workspaces only; business details are never seeded, so
  the components hide their empty rows until the owner fills them in. Adapt
  the messages to this product when the goal is agreed; the published site
  starts empty.
- **Routing.** `lib/navigation.ts` is a small router (`usePathname`,
  `navigate`) and `Link` from `components/navigation` changes pages without a
  reload; add product pages in `frontend/src/app/routes.tsx`. The server
  already answers every non-`/api` page with `index.html`.

## Design system

- Build UI from `components/ui` (shadcn/ui on Radix) and Tailwind utilities.
  Add a missing primitive with `npx shadcn@latest add <component>` instead of
  writing a one-off.
- The template's look (Geist, the neutral palette, a centred column) is only a
  starting point. Apply the design brief before building screens: its fonts
  (`npm i -E -w frontend @fontsource-variable/<name>`), its colour, radius,
  shadow and gradient tokens for both themes in `styles/globals.css`, and the
  `components/ui` styling it describes.
- The palette comes from the product's world (its materials, place and
  audience), not from the template: start from the direction
  `node .komuta/harness/bin/komuta-agents design-direction` draws (direction,
  base, accent, fonts and surfaces), make it concrete and give a reason in the brief
  for any departure. Not a purple-blue gradient, not a cream background with
  serif headings and soft white cards whatever the accent, not the template's
  grey as it is. The accent covers at most about 10% of a screen: the main
  action, the selected state and the signature detail, not every nav item,
  avatar, tab and badge at once.
- Use the semantic colour tokens in `styles/globals.css` (`background`,
  `foreground`, `primary`, `muted`, `brand`, `success`, `destructive`, …). Never
  hard-code hex/rgb colours or arbitrary pixel values; add a token when the
  brief needs a new value. Both light and dark themes must stay correct.
- Each screen follows the layout, imagery and motion the brief gives it. No
  page that is only a centred stack of identical white cards; the first screen
  shows the product itself (a live preview, an illustration or a real photo),
  never a grey placeholder. The bar is that the person who asked for it
  says "wow" on first opening: on a landing or showcase screen a rich, layered
  visual over at least 40% of the first screen, entrance and scroll motion
  (off under `prefers-reduced-motion`), at least one full-width band, opaque
  or blurred sticky bars and, for products people choose by looking (food,
  beauty, places, catalogues), the product itself in the owner's real photos
  (an illustration until they arrive, never stock photos); a working
  panel shows the product's live data instead — see the `visual-design` skill.
- Photos come from the chat tool `komuta_search_sandbox_images` (the agent
  tool `search_images` where it is offered): search in
  English, look at the thumbnails, pick the ones that truly show the thing and
  run the `komuta-images add` command it prints with SLUG replaced by a short
  name and KIND by hero, card or thumb. It saves the photo under
  `frontend/public/images` and records its credit in `CREDITS.json` there.
  Never invent an image address, download an image any other way or hotlink
  another site. Stock photos set the mood only (first screen, full-width
  bands, section backgrounds): product cards, catalogue items, menu dishes
  and anything for sale never show a stock photo. They show the owner's own
  photos or, until those arrive, an SVG from
  `komuta-images illustration --as SLUG --kind product`. When the search has
  nothing fitting, is unavailable or fails, draw SVG art the same way
  (`--kind hero`, `card` or `thumb`) and build on it. The footer shows every
  line of the `footer` list in `CREDITS.json` in the product's language
  (for example "Fotoğraflar: Pexels"), each linking its source (`url`) and,
  where the line has one, its licence (`licenseUrl`); it includes "Images
  via Openverse" and each Openverse image's creator and licence whenever an
  Openverse image is used. Every photo
  `<img>` sets width and height and `object-fit: cover`; the hero loads
  eagerly, every other photo has `loading="lazy"` (logos, the favicon and
  icons are exempt). Faces from stock photos never pose as customer
  testimonials.
- Icons come from `lucide-react`. Keep a clear type scale, a deliberate accent
  and generous, consistent spacing.
- Every screen that loads data shows four states: **loading** (skeleton),
  **empty** (a helpful call to action), **error** (plain-language message with a
  retry) and **filled**. Mutations show progress and disable double submits.
- Layouts are responsive from 375 px phones to wide desktops. Every input has a
  label, every icon-only button has an accessible name, focus stays visible and
  motion respects `prefers-reduced-motion`.
- On touch screens every control is at least 44 × 44 px. The `ui` button and
  input already grow on coarse pointers; keep that when you add or restyle a
  control, and never shrink a hit area below it.
- Write real, specific copy. No lorem ipsum, no placeholder data in the UI.
  Copy never promises a feature that does not work yet (a reminder, an e-mail,
  an SMS, a payment): build it or leave the claim out.
- The product has its own name, a simple logo mark, a favicon and a page
  title; the template's name and icon do not ship.
- Every screen opens filled. Realistic sample data specific to the product
  (real-sounding names, prices, dates, never "Test 1") comes from a
  development seed, started with the server (not from the app factory tests
  use), that runs only when the
  `SANDBOX_PREVIEW_HOST` environment variable is set (only a Komuta workspace
  sets it, a published service does not) and the database is empty; it is
  never a migration and the UI never hard-codes it. The empty state is still
  built and tested.

## Before you say it is done

1. Run `npm run check` and fix every failure. Show the summary to the user.
2. Add or update tests for the behaviour you changed.
3. For UI work, look at the running preview at desktop width and at 375 px, in
   light and dark themes (`komuta-preview check` takes the screenshots when
   the workspace has it). Fix every PROBLEM line it lists, such as placeholder
   images or text, low text contrast or unlabeled form fields. NOTE lines are
   advice to weigh against the design brief, such as a hero under 40% of the
   first screen on a landing page. Then review the page against the design
   brief with the checklist in the `visual-design` skill and fix what looks
   wrong.
4. Update `.komuta/CONTEXT.md`.
5. Run `npm run check` again right before saving to GitHub.

## Commands

```sh
npm run check     # types, lint, format, duplicate code and all tests
npm test          # backend and frontend tests
npm run format    # apply Prettier
npm run migrate   # apply pending migrations
npm run build     # production build of the frontend
```

The workspace runs `python3 scripts/dev.py`, which applies migrations and
supervises the API (port 8000) and Vite (port 5173, proxies `/api`).
If the API crashes and stops answering HTTP for two minutes, the development
command exits so the workspace reports the stopped server; fix the error and
restart development. The supervisor checks this with `GET /__komuta/dev-supervisor`
every few seconds (any status counts); keep that path out of rate limits and
session middleware.

<!-- komuta-agents:begin agent-team -->
<!-- GENERATED — kaynak: .komuta/harness/workflows/agents-section.md; elle düzenlemeyin -->

## Agent team

Work in this project can be run by a request-sized agent team. Its neutral sources live in
`.komuta/harness/` (template) and `.komuta/team/` (this project's team). Platform agent,
skill, command and permission files are generated from them by `npm run agents:sync`:
change the source, never the generated file. The guide is `.komuta/harness/README.md`.

1. Run `npm run team -- status`. Without a team, start with `npm run team -- assess`
   on `.komuta/work/request.md`.
2. Follow the workflow it names in `.komuta/harness/workflows/`.
3. Before each task read only the doing instance's file (`.komuta/team/agents/<name>.md`)
   and the story. Without subagents, run the roles one after another in this session and
   do not reuse the previous role's reasoning.
4. Load a skill by reading `.komuta/harness/skills/<name>/SKILL.md` when the platform does
   not load it for you.
5. Commit only with `node .komuta/harness/bin/komuta-agents commit`; it checks the role,
   paths and story rules. Never push: the platform saves to GitHub.

`npm run check` includes the team checks. These steps add to the working agreement above
and `.komuta/CONTEXT.md`; they do not replace them.
<!-- komuta-agents:end -->
