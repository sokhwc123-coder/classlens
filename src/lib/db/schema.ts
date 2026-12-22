// 데이터베이스 스키마. PostgreSQL(운영)과 PGlite(로컬·테스트)에서 동일하게 동작한다.
// 모든 구문은 재실행해도 안전(idempotent)해야 한다.
export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS lessons (
  id UUID PRIMARY KEY,
  join_code TEXT NOT NULL UNIQUE,
  teacher_key_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  grade_label TEXT NOT NULL DEFAULT '',
  learning_goal TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  join_open BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS checks (
  id UUID PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  position INT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('diagnostic','reassessment')),
  prompt TEXT NOT NULL,
  criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  expected_misconceptions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ask_confidence BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed')),
  linked_check_id UUID REFERENCES checks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  UNIQUE (lesson_id, position)
);

CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  nickname_key TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, nickname_key)
);

CREATE TABLE IF NOT EXISTS responses (
  id UUID PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  check_id UUID NOT NULL REFERENCES checks(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  confidence SMALLINT CHECK (confidence IN (1,2,3)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (check_id, participant_id)
);

CREATE TABLE IF NOT EXISTS analysis_runs (
  id UUID PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  check_id UUID NOT NULL REFERENCES checks(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('ai','precomputed','mock')),
  model TEXT,
  prompt_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running','done','error')),
  error TEXT,
  summary JSONB,
  usage JSONB,
  response_count INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  duration_ms INT
);

CREATE TABLE IF NOT EXISTS classifications (
  id UUID PRIMARY KEY,
  run_id UUID NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
  response_id UUID NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
  response_updated_at TIMESTAMPTZ NOT NULL,
  ai_category TEXT NOT NULL,
  ai_confidence TEXT NOT NULL,
  criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  rationale TEXT NOT NULL DEFAULT '',
  flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  pattern_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  teacher_category TEXT,
  teacher_note TEXT,
  reviewed_at TIMESTAMPTZ,
  UNIQUE (run_id, response_id)
);

-- 학생별 재평가 (2026-12-21): 기존 DB에도 적용되도록 열 추가
ALTER TABLE checks ADD COLUMN IF NOT EXISTS personalization JSONB;

CREATE INDEX IF NOT EXISTS idx_checks_lesson ON checks(lesson_id);
CREATE INDEX IF NOT EXISTS idx_participants_lesson ON participants(lesson_id);
CREATE INDEX IF NOT EXISTS idx_responses_check ON responses(check_id);
CREATE INDEX IF NOT EXISTS idx_responses_lesson ON responses(lesson_id);
CREATE INDEX IF NOT EXISTS idx_runs_check ON analysis_runs(check_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_started ON analysis_runs(started_at);
CREATE INDEX IF NOT EXISTS idx_class_run ON classifications(run_id);
-- ===== 쓰기 발자국 (WriteTrail) — docs/writetrail/DESIGN.md §5 =====
CREATE TABLE IF NOT EXISTS wt_tasks (
  id UUID PRIMARY KEY,
  join_code TEXT NOT NULL UNIQUE,
  teacher_key_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  grade_label TEXT NOT NULL DEFAULT '',
  min_words INT NOT NULL,
  max_words INT NOT NULL,
  time_limit_min INT NOT NULL,
  rubric JSONB NOT NULL DEFAULT '[]'::jsonb,
  policy JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed')),
  current_stage SMALLINT NOT NULL DEFAULT 1 CHECK (current_stage BETWEEN 1 AND 4),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wt_students (
  id UUID PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES wt_tasks(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  nickname_key TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  consented_at TIMESTAMPTZ,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (task_id, nickname_key)
);

CREATE TABLE IF NOT EXISTS wt_docs (
  student_id UUID PRIMARY KEY REFERENCES wt_students(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES wt_tasks(id) ON DELETE CASCADE,
  stage SMALLINT NOT NULL DEFAULT 1 CHECK (stage BETWEEN 1 AND 4),
  plan_text TEXT NOT NULL DEFAULT '',
  draft_text TEXT NOT NULL DEFAULT '',
  final_text TEXT NOT NULL DEFAULT '',
  reflection TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS wt_snapshots (
  id BIGSERIAL PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES wt_students(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES wt_tasks(id) ON DELETE CASCADE,
  stage SMALLINT NOT NULL,
  t_ms INT NOT NULL,
  text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wt_events (
  id BIGSERIAL PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES wt_students(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES wt_tasks(id) ON DELETE CASCADE,
  stage SMALLINT NOT NULL,
  t_ms INT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('paste','paste_blocked','away','ai','stage','submit')),
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wt_reviews (
  student_id UUID PRIMARY KEY REFERENCES wt_students(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES wt_tasks(id) ON DELETE CASCADE,
  viva JSONB,
  viva_source TEXT CHECK (viva_source IN ('ai','precomputed','mock','rule')),
  rubric_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  teacher_note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ
);

-- 제출 후 피드백 (2026-12-22 추가: 이미 있는 DB 에도 안전하게)
ALTER TABLE wt_reviews ADD COLUMN IF NOT EXISTS feedback JSONB;

CREATE INDEX IF NOT EXISTS idx_wt_tasks_activity ON wt_tasks(last_activity_at);
CREATE INDEX IF NOT EXISTS idx_wt_students_task ON wt_students(task_id);
CREATE INDEX IF NOT EXISTS idx_wt_docs_task ON wt_docs(task_id);
CREATE INDEX IF NOT EXISTS idx_wt_snapshots_student ON wt_snapshots(student_id, id);
CREATE INDEX IF NOT EXISTS idx_wt_snapshots_task ON wt_snapshots(task_id);
CREATE INDEX IF NOT EXISTS idx_wt_events_student ON wt_events(student_id, id);
CREATE INDEX IF NOT EXISTS idx_wt_events_task ON wt_events(task_id, kind);
CREATE INDEX IF NOT EXISTS idx_wt_events_ai_created ON wt_events(created_at) WHERE kind = 'ai';
CREATE INDEX IF NOT EXISTS idx_wt_reviews_task ON wt_reviews(task_id);
`;
