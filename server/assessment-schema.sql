-- Assessment questions stay separate from the public practice bank.
-- Apply only alongside the application changes that use these tables.
CREATE TABLE IF NOT EXISTS assessment_questions (
 id uuid PRIMARY KEY,
 level_id integer NOT NULL REFERENCES levels(id),
 title text NOT NULL,
 statement text NOT NULL,
 input_format text NOT NULL,
 output_format text NOT NULL,
 constraints text NOT NULL,
 difficulty text NOT NULL,
 topic text NOT NULL,
 cases jsonb NOT NULL,
 reference_code text NOT NULL DEFAULT '',
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS assessment_attempts (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES users(id),
 level_id integer NOT NULL REFERENCES levels(id),
 status text NOT NULL DEFAULT 'active',
 started_at timestamptz NOT NULL DEFAULT now(),
 submitted_at timestamptz,
 score numeric,
 feedback text,
 reviewer_id uuid REFERENCES users(id)
);
ALTER TABLE assessment_attempts ADD COLUMN IF NOT EXISTS hint_question_id uuid REFERENCES assessment_questions(id);
CREATE TABLE IF NOT EXISTS assessment_answers (
 attempt_id uuid NOT NULL REFERENCES assessment_attempts(id),
 question_id uuid NOT NULL REFERENCES assessment_questions(id),
 position integer NOT NULL CHECK(position BETWEEN 1 AND 2),
 code text NOT NULL DEFAULT '',
 question_snapshot jsonb NOT NULL,
 PRIMARY KEY(attempt_id,question_id),
 UNIQUE(attempt_id,position)
);
ALTER TABLE assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON assessment_questions, assessment_attempts, assessment_answers FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
   EXECUTE format('REVOKE ALL ON assessment_questions, assessment_attempts, assessment_answers FROM %I', role_name);
  END IF;
 END LOOP;
END $$;
