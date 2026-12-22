# Pinkbook

**Please [click here to try Pinkbook online](https://pinkbook-20-89-97-249.sslip.io/).**

To see what I built, [read the Pinkbook case study](https://karson421.github.io/portfolio/work/pinkbook/). You can also [visit my portfolio website](https://karson421.github.io/portfolio/) or [view my CV online](https://karson421.github.io/portfolio/profile.html).

Browse a community journal, find stories by title or author and publish posts from a personal writing space.

**SvelteKit · Express · Node.js · SQLite**

[![Pinkbook interface](https://karson421.github.io/portfolio/assets/pinkbook.jpg)](https://pinkbook-20-89-97-249.sslip.io/)

## Try it

Search for a story, open its comments, then choose **Try the writer demo** to explore the publishing tools.

## Explore the code

- [Frontend — StorySearch.svelte](frontend/src/lib/components/StorySearch.svelte)
- [Backend — article-dao.js](backend/src/data/article-dao.js)

## Project source and attribution

- Source project: `UOA-PGCERT-LY-2024/project-group-1`, a private team repository.
- This is an independent working copy with a new Git history. The source repository is unchanged.
- This was a team project. This showcase does not claim that Karson built the full application alone.
- The project notes provisionally attribute the following work to Karson — account-related frontend and backend work, Svelte UI, avatar upload and preview, and some comment-state behavior.
- No teammate names or contact details are reproduced here.

## Technology

SvelteKit, JavaScript, Node.js, Express and SQLite.

## Run locally

Use a recent Node.js LTS release.

1. In `backend/`, run `npm install`.
2. Copy `backend/.env.example` to `backend/.env`.
3. In `backend/`, run `npm start`. The app creates the database schema and seeds 22 sample stories from six authoring accounts (the local demo account, three fictional contributors, and two short public-domain excerpts), ten fictional reader accounts, reader comments, and likes. An existing empty SQLite file is initialized too. Image attribution is recorded in `MEDIA-SOURCES.md`.
4. In `frontend/`, run `npm install`.
5. Copy `frontend/.env.example` to `frontend/.env`.
6. In `frontend/`, run `npm run dev`.
7. Open `http://localhost:5175`. The API runs at `http://localhost:3030/api`. Keep both URLs on localhost for session cookies.

The local demo login is **showcase** / **blog-showcase-demo**. This account and password exist only to make the local showcase easy to try. The additional reader names and all sample stories and comments are fictional. Seeding is idempotent and adds missing sample records to an existing local database without deleting user-created records. You can also register a separate local account. Local demo data is seeded outside production mode. Set `APP_MODE=production` or `NODE_ENV=production` for production behavior. Production requires a strong `JWT_KEY` and an explicit frontend origin. Sample content is opt-in through `SEED_SHOWCASE=true`.

The article editor is local and does not need a TinyMCE cloud key. Authors can write a new story or edit their own published stories from **My stories** or the story page. User-created article text is escaped before it is rendered as HTML.

## Test

From `backend/`, run `npm test`. The integration test starts with a pre-existing empty SQLite file and exercises schema creation, demo seed data, CORS, login, authenticated profile access, registration, article creation and reading, and persistence after restart.

The responsive journal layout includes story search and sorting, article detail pages, likes, and a reader discussion. Team account and article records from the original project are not included. Existing image files are included with the source snapshot. This repository has no open-source license.
