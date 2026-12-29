export const up = (pgm) => {
  pgm.sql(`
    CREATE TABLE latest_successful_import (
      singleton_id smallint PRIMARY KEY CHECK (singleton_id = 1),
      imported_at timestamptz NOT NULL,
      source_filename text NOT NULL,
      optional_columns text[] NOT NULL DEFAULT ARRAY[]::text[]
    );

    CREATE TABLE issue_sprint_records (
      issue_key text NOT NULL CHECK (btrim(issue_key) <> ''),
      summary text NOT NULL CHECK (btrim(summary) <> ''),
      project text NOT NULL CHECK (btrim(project) <> ''),
      sprint_name text NOT NULL CHECK (btrim(sprint_name) <> ''),
      sprint_state text NOT NULL CHECK (sprint_state IN ('Active', 'Closed')),
      issue_type text NOT NULL CHECK (btrim(issue_type) <> ''),
      status text NOT NULL CHECK (btrim(status) <> ''),
      assignee text,
      story_points numeric CHECK (story_points IS NULL OR story_points >= 0),
      due_date date,
      updated_at timestamptz,
      blocked boolean,
      sprint_start date,
      sprint_end date,
      sprint_goal text,
      PRIMARY KEY (issue_key, sprint_name)
    );

    CREATE INDEX issue_sprint_records_sprint_idx
      ON issue_sprint_records (sprint_name);
    CREATE INDEX issue_sprint_records_status_idx
      ON issue_sprint_records (status);

    CREATE TABLE latest_import_attempt (
      singleton_id smallint PRIMARY KEY CHECK (singleton_id = 1),
      attempted_at timestamptz NOT NULL,
      operator_name text NOT NULL,
      outcome text NOT NULL CHECK (outcome IN ('success', 'failure')),
      validation_details jsonb NOT NULL DEFAULT '{}'::jsonb,
      source_filename text NOT NULL
    );
  `);
};

export const down = (pgm) => {
  pgm.sql(`
    DROP TABLE latest_import_attempt;
    DROP TABLE issue_sprint_records;
    DROP TABLE latest_successful_import;
  `);
};
