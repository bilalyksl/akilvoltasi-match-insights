-- Run in an empty, in-memory PostgreSQL instance.
CREATE SCHEMA quiz_demo;

-- Word display keeps dotted and dotless I distinct. Comparison accepts both.
CREATE FUNCTION quiz_demo.display_word(value text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT upper(replace(replace(trim(coalesce(value, '')), 'i', 'İ'), 'ı', 'I'))
$$;

CREATE FUNCTION quiz_demo.compare_word(value text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT replace(quiz_demo.display_word(value), 'İ', 'I')
$$;

-- The shared pool accepts a single already-capitalized alphabetic character.
CREATE FUNCTION quiz_demo.playable_letter(value text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(value ~ '^[[:alpha:]]$' AND value = quiz_demo.display_word(value), false)
$$;

CREATE FUNCTION quiz_demo.hint_limit(word text)
RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT greatest(0, length(coalesce(word, '')) - 2)
$$;

CREATE FUNCTION quiz_demo.word_points(word text)
RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT 100 * length(regexp_replace(word, '[^[:alpha:]]', '', 'g'))
$$;

-- The caller supplies a reference time and the current XP rate for repeatable tests.
CREATE TABLE quiz_demo.events (
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  multiplier numeric(4,2) NOT NULL CHECK (multiplier BETWEEN 1 AND 10),
  active boolean NOT NULL DEFAULT true,
  CHECK (ends_at > starts_at)
);

CREATE FUNCTION quiz_demo.win_xp(wins integer, rate integer, at_time timestamptz)
RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT (greatest(wins, 0) * rate * coalesce(max(multiplier), 1))::integer
  FROM quiz_demo.events
  WHERE active AND starts_at <= at_time AND at_time < ends_at
$$;

-- XP delta for a single update to the same solo run.
CREATE FUNCTION quiz_demo.solo_xp_delta(
  was_finished boolean, now_finished boolean, is_member boolean,
  correct integer, score integer, one_win_xp integer
) RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN NOT was_finished AND now_finished AND is_member
    AND correct > 0 AND score > 0
    THEN greatest(0, coalesce(one_win_xp, 0) / 2)
    ELSE 0 END
$$;
