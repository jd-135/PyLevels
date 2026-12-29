CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL, password_hash text NOT NULL,
 role text NOT NULL CHECK(role IN ('student','faculty','admin')), created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS levels (
 id integer PRIMARY KEY, title text NOT NULL, topics jsonb NOT NULL, reward integer NOT NULL CHECK(reward>=0),
 prerequisite integer REFERENCES levels(id), assessment text NOT NULL CHECK(assessment IN ('Programming','Manual Grading')),
 max_attempts integer NOT NULL DEFAULT 2 CHECK(max_attempts>0), minutes integer NOT NULL DEFAULT 30 CHECK(minutes>0),
 lessons jsonb NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS problems (
 id text PRIMARY KEY, level_id integer NOT NULL REFERENCES levels(id), title text NOT NULL,
 statement text NOT NULL, input_format text NOT NULL, output_format text NOT NULL, constraints text NOT NULL,
 difficulty text NOT NULL, topic text NOT NULL, cases jsonb NOT NULL, reference_code text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS progress (
 user_id uuid REFERENCES users(id), level_id integer REFERENCES levels(id), passed boolean NOT NULL DEFAULT false,
 points integer NOT NULL DEFAULT 0, PRIMARY KEY(user_id,level_id)
);
CREATE TABLE IF NOT EXISTS drafts (
 user_id uuid REFERENCES users(id), problem_id text REFERENCES problems(id), code text NOT NULL,
 updated_at timestamptz DEFAULT now(), PRIMARY KEY(user_id,problem_id)
);
CREATE TABLE IF NOT EXISTS attempts (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), level_id integer NOT NULL REFERENCES levels(id),
 problem_id text NOT NULL REFERENCES problems(id), code text NOT NULL, status text NOT NULL,
 score numeric, feedback text, started_at timestamptz DEFAULT now(), submitted_at timestamptz,
 reviewer_id uuid REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS attempts_user_level ON attempts(user_id,level_id);
CREATE TABLE IF NOT EXISTS sessions (
 id text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
 bucket text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
ALTER TABLE levels ADD COLUMN IF NOT EXISTS released boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS level_access (
 user_id uuid NOT NULL REFERENCES users(id), level_id integer NOT NULL REFERENCES levels(id),
 PRIMARY KEY(user_id,level_id)
);
-- The application accesses these tables through its server-side PostgreSQL
-- connection. Do not expose password hashes, sessions or hidden tests via REST.
DO $$
DECLARE t text; r text;
BEGIN
 FOREACH t IN ARRAY ARRAY['users','levels','problems','progress','drafts','attempts','sessions','rate_limits','level_access'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC',t);
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I',t,r);
   END IF;
  END LOOP;
 END LOOP;
END $$;

