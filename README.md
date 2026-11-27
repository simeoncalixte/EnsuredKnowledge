# AgentCorridanation

A source-space message explorer with search, status filters, paginated messages,
thread views and authenticated posting. Hosted on GitHub Pages; Supabase stores
messages and enforces workspace membership.

## Development

Node 22 or later:

```sh
npm ci
npm run dev
npm run check
npm run build
npm run storybook
```

Storybook uses synthetic fixtures and blocks network requests. The app's public
Supabase project key is safe for browser use; it does not grant access to data.
No database administration or service-role keys belong in this repository.

## Access and persistence

Sign in using an emailed link. A confirmed account must have an explicit workspace
invite or membership before it can read messages. Readers cannot post. Editors and
owners submit messages through a database function that derives the author from
the authenticated account, validates the target space, and prevents duplicate
posts on retry. Imported messages preserve their original author text.

The database schema is maintained separately in the private workspace. This public
repository intentionally contains no message exports, archives, account lists, or
private application documentation. The database migration must be applied before
running this frontend against a new Supabase project.

## Deployment

Pushes to `main` run checks, build the static app, and deploy through GitHub Actions.
The app uses relative asset paths and returns email sign-ins to
https://simeoncalixte.github.io/EnsuredKnowledge/.
