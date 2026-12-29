# PyLevels

A Python learning website with six syllabus levels, 51 practice problems, timed two-question assessments, progress tracking, and admin grading.

## Local development

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Without DATABASE_URL, development uses a persistent local PostgreSQL-compatible PGlite database. The local student demo is student@local.test with password pylevels123. Existing default staff passwords are rotated on startup. No staff accounts are created automatically.

## Production on Vercel

1. Create a PostgreSQL database, such as a Supabase project. Obtain its serverless-compatible connection string.
2. Copy .env.example to .env locally. Set DATABASE_URL to the Supabase PostgreSQL connection string. TLS certificate verification is enabled. If your provider requires a custom CA, set DB_CA_CERT.
3. Run `node --env-file=.env scripts/seed.js` to initialize the database and seed the curriculum. Seeding does not overwrite existing records.
4. Import this GitHub repository into Vercel. Select Next.js, Node.js 22 or newer, and the root directory. Configure DATABASE_URL in Production environment variables. Keep secrets out of Git.
5. Deploy and verify registration, level access, Run and Submit, and faculty review. Configure Preview variables against a separate database if using previews.
6. Provision up to two administrators using `ADMIN_EMAILS` (comma-separated) and `ADMIN_PASSWORD` in your private environment, then run `node --env-file=.env scripts/create-admin.js`. Existing matching accounts are promoted and their sessions revoked. Public registration creates students only. Faculty accounts must be provisioned by a database administrator.

## Operations

`npm test` runs unit and local database integration tests. `npm run build` builds the frontend. `node scripts/http-smoke.js` tests a local HTTP deployment.

The API uses database-backed fixed-window limits of 20 authentication requests per 15 minutes, 300 general API requests per minute, and 30 compiler requests per minute per IP. Use Vercel Firewall rules for additional edge protection. Review traffic before enforcing new rules. Expired rate-limit rows can be periodically removed with `DELETE FROM rate_limits WHERE expires_at < now()`.

The upstream compiler sends code to Judge0 or Wandbox when cloud execution is used. Interactive Python runs use Pyodide when available. Never submit secrets as code. Public source includes seed solutions and test cases, so this repository is suitable for practice and teaching, with limitations for high-stakes assessments.

The assessment bank is stored separately in the database and is not seeded from this public repository. An administrator manages it through the Assessments tab. Each level requires at least 20 active questions. The active private bank contains 20 questions per level built from five variations of four multi-step exercise patterns per level. Selected questions are visible to a student during that student's attempt. Browser fullscreen and copy restrictions are deterrents, not guarantees against copying or inspection.

Compiler source adapted from https://github.com/jd-135/Online-compiler (MIT), commit 82fc37a269e5efff7859a038127c3328902869ba. The original proxy is preserved in server/compilerProxy.js behind an authenticated Python-only endpoint.
