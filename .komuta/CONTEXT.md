# Project context

The coding assistant keeps this file current so work can continue across days.
Read it before every session; update it after every meaningful change.

## Goal

Cıvıl: a small social app. Members sign up with a username and password, share short
posts (max 280 characters) and delete their own posts. One shared home page lists
every member's posts, newest first; reading needs no account. No likes, comments,
follows, photo upload, e-mail or SMS.

## Visual direction

Dark navy hero with a yellow accent and a speech-bubble logo mark, Bricolage
Grotesque headings and Figtree body text, light and dark themes. The hero shows
sample posts as stacked chat bubbles; the shared feed sits below it with the
composer or a sign-up prompt beside it.

## Decisions

- Started from the Komuta node-react-v1 template. See `AGENTS.md` for the house rules.
- The owner is never asked to find or copy a value from files, `.env`, code, logs
  or settings. See "The owner never looks up a value" in `AGENTS.md`.
- Template start page and Notes feature were removed; members and posts replace them.
- Members use their own session cookie (`member_session`), separate from the admin one.
- Only the author can delete a post (403 for others, 401 when signed out).

## Done

- Identity, hero, shared feed, composer, post card with confirm-before-delete.
- Members API (register, sign-in, sign-out, session) and posts API (list, create, delete),
  with migration `0005`, service tests and screen tests; all pass.
- Live try: register, post, list, own delete (204), other's delete (403), signed-out (401).
- Business skeletons from the template (admin panel with first-visit password setup,
  contact inbox, legal pages) are still in place.

- Admin panel "Paylaşımlar" section lists every post (read-only, `GET /api/admin/posts`).

## Next

- Optional: let the owner delete posts from the admin panel.
- Business details (contact, social) stay empty until the owner enters them in the admin panel.
