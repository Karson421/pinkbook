# Pinkbook

**Please [click here to try Pinkbook online](https://pinkbook-20-89-97-249.sslip.io/).**

To see what I built, [read the Pinkbook case study](https://karson421.github.io/portfolio/work/pinkbook/). You can also [visit my portfolio website](https://karson421.github.io/portfolio/) or [view my CV online](https://karson421.github.io/portfolio/profile.html).

Browse a community journal, find stories by title or author and publish posts from a personal writing space.

**SvelteKit · Express · Node.js · SQLite**

| Explore the feed | Manage stories |
| --- | --- |
| ![Explore the feed](docs/pinkbook.webp) | ![Manage stories](docs/stories.webp) |

## My contribution

My team work focused on account screens, user APIs and [avatar selection and preview](frontend/src/lib/components/userComponents/UserAvatarRegister.svelte). Try choosing a picture during registration, then sign in to check that the saved profile matches the preview.

The public demo also needs to let a recruiter edit a story without changing the next visitor’s journal. The [seed routine](backend/src/data/showcase-seed.js) gives each writer independent copies. Follow [story search](frontend/src/lib/components/StorySearch.svelte) and the [article queries](backend/src/data/article-dao.js) to see how readers find published work.

## Try it

Search for a story, open its comments, then choose **Try the writer demo** to explore the publishing tools.

## What visitors see

Explore features *The useful beauty of everyday objects* whenever it is available. The selection stays fixed across visits. If the story is missing, the homepage uses the first available result.

In production, **Try the writer demo** creates an independent writer with a 24-hour session cookie. With `SEED_SHOWCASE=true`, [the seed routine](backend/src/data/showcase-seed.js) copies the same three starter stories into each new journal. The copies have independent IDs, comments and likes. They are published examples omitted from the public feed, not private drafts. The shared development login described below behaves differently.

## Run locally

Verified from a fresh clone on macOS arm64 with Node.js 26.13.1 and npm 11.20.0.

Use Git, Node.js with npm and a POSIX shell (macOS, Linux or WSL). Run these commands in a new directory. Keep existing private environment files when updating an older checkout.

```sh
git clone https://github.com/Karson421/pinkbook.git
cd pinkbook
```

**Terminal 1 · API** — from the repository root

```sh
cd backend
npm ci
cp .env.example .env
npm test
npm start
```

**Terminal 2 · web app** — from the same repository root

```sh
cd frontend
npm ci
cp .env.example .env
npm run build
npm run dev
```

Open [localhost:5175](http://localhost:5175). The API at [localhost:3030/api/articles](http://localhost:3030/api/articles) should return JSON. Keep both hosts on localhost for cookies. If you change ports, update `FRONTEND_ORIGIN` in the backend and `PUBLIC_API_BASE_URL` and `PUBLIC_IMAGES_URL` in the frontend. Restart both servers after edits. Stop them with Ctrl+C.

## Local data and configuration

The API creates the SQLite file at `DB_FILENAME` and seeds 22 stories, reader comments and likes. See [media credits](MEDIA-SOURCES.md). If native SQLite or bcrypt installation falls back to compilation, install Python 3 and your platform’s C++ build tools.

The local demo login is **showcase** / **blog-showcase-demo**. This account and password exist only to make the local showcase easy to try. The additional reader names and all sample stories and comments are fictional. Seeding is idempotent and adds missing sample records to an existing local database without deleting user-created records. You can also register a separate local account. Local demo data is seeded outside production mode. Set `APP_MODE=production` or `NODE_ENV=production` for production behavior. Production requires a strong `JWT_KEY` and an explicit frontend origin. Sample content is opt-in through `SEED_SHOWCASE=true`.

The article editor is local and does not need a TinyMCE cloud key. Authors can write a new story or edit their own published stories from **My stories** or the story page. User-created article text is escaped before it is rendered as HTML.

## Test

From `backend/`, run `npm test`. The integration test starts with a pre-existing empty SQLite file and exercises schema creation, demo seed data, CORS, login, authenticated profile access, registration, article creation and reading, and persistence after restart.

The responsive journal layout includes story search and sorting, article detail pages, likes, and a reader discussion. Team account and article records from the original project are not included. Existing image files are included with the source snapshot. This repository has no open-source license.

## Deployment note

The locked dependency tree produced npm audit warnings during clean installation. Review the findings in each npm directory before deployment. The steps above are for local evaluation.

## Project history

This showcase grew out of `UOA-PGCERT-LY-2024/project-group-1`, a private university team project. The public copy has separate Git history. The contribution summary reflects project notes and some original components were later revised by teammates.
