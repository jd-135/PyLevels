# PyLevels

A Python learning website with six syllabus levels, 51 practice problems and reference solutions, timed assessments, progress tracking, and faculty grading.

## Local development

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Without DATABASE_URL, development uses a persistent local PostgreSQL-compatible PGlite database. Local demo accounts are student@local.test, faculty@local.test and admin@local.test, all with password pylevels123. These accounts are never created in production.

## Production on Vercel

1. Create a PostgreSQL database, such as a Supabase project. Obtain its serverless-compatible connection string.
2. Copy .env.example to .env locally. Set DATABASE_URL and strong, distinct ADMIN_INVITE_CODE and FACULTY_INVITE_CODE values.
3. Run `node --env-file=.env scripts/seed.js` to initialize the database and seed the curriculum. Seeding does not overwrite existing records.
4. Import this GitHub repository into Vercel. Select Vite, Node.js 22 or newer, and the root directory. Configure DATABASE_URL and both invitation codes in Production environment variables. Keep secrets out of Git.
5. Deploy and verify registration, level access, Run and Submit, and faculty review. Configure Preview variables against a separate database if using previews.
6. Register an admin using the invitation code. Staff codes grant access to privileged accounts, so keep them private.

## Operations

`npm test` runs unit and local database integration tests. `npm run build` builds the frontend. `node scripts/http-smoke.js` tests a local HTTP deployment.

The API uses database-backed fixed-window limits of 20 authentication requests per 15 minutes, 300 general API requests per minute, and 30 compiler requests per minute per IP. Use Vercel Firewall rules for additional edge protection. Review traffic before enforcing new rules. Expired rate-limit rows can be periodically removed with `DELETE FROM rate_limits WHERE expires_at < now()`.

The upstream compiler sends code to Judge0 or Wandbox when cloud execution is used. Interactive Python runs use Pyodide when available. Never submit secrets as code. Public source includes seed solutions and test cases, so this repository is suitable for practice and teaching, with limitations for high-stakes assessments.

Compiler source adapted from https://github.com/jd-135/Online-compiler (MIT), commit 82fc37a269e5efff7859a038127c3328902869ba. The original proxy is preserved in server/compilerProxy.js behind an authenticated Python-only endpoint.
