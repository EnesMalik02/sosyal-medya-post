# Project context

The coding assistant keeps this file current so work can continue across days.
Read it before every session; update it after every meaningful change.

## Goal

Not decided yet. Ask the user what they want to build and write it here in one
or two sentences.

## Visual direction

Not decided yet. Before the first screen write the design brief in
`.komuta/work/ux/design.md` with the `visual-design` skill and summarise it
here in 3–4 sentences (personality, colours, fonts, main layout, signature
detail).

## Decisions

- Started from the Komuta node-react-v1 template. See `AGENTS.md` for the house rules.
- The owner is never asked to find or copy a value from files, `.env`, code, logs
  or settings: a password is set on screen by the owner, or the system handles it
  and tells the owner in the chat. See "The owner never looks up a value" in
  `AGENTS.md`.
- The preview opens on the template's temporary start page
  (`frontend/src/app/start-page/`), in the visitor's language. It is not part of the
  product: the first product screen replaces it and the folder is deleted.

## Done

- Template start page in Turkish and English, with no technical words.
- Template Notes API and its reference UI (`frontend/src/features/notes`, not shown on
  the page): loading, empty, error and filled states end to end.
- Business skeletons (see "Business skeletons" in `AGENTS.md`): business details
  with an admin form, the `/admin` panel whose owner chooses their own password on
  the first visit, a reusable status list, the contact form with its inbox, and draft
  legal pages in Turkish and English filled from the business details.

## Next

- Agree the goal with the user, put the product's name in `frontend/src/app/site.ts`
  and write the design brief.
- Replace the start page with the first product screen.
- Set `locale` and `takesOrders` in `frontend/src/app/site.ts` and adapt the neutral
  sample messages in `backend/src/db/sample-data.ts` to this product. Business details
  stay empty until the owner enters them in the admin panel; never invent them.
