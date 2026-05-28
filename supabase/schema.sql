CREATE TABLE champions (
  id SERIAL PRIMARY KEY,
  champion_id INTEGER NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL,
  slug VARCHAR(64) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE match_participants (
  id BIGSERIAL PRIMARY KEY,
  match_id VARCHAR(32) NOT NULL,
  puuid VARCHAR(78) NOT NULL,
  champion_id INTEGER NOT NULL REFERENCES champions(champion_id),
  win BOOLEAN NOT NULL,
  kills SMALLINT,
  deaths SMALLINT,
  assists SMALLINT,
  damage_dealt INTEGER,
  queue_id SMALLINT NOT NULL DEFAULT 450,
  patch VARCHAR(8),
  played_at TIMESTAMPTZ NOT NULL,
  UNIQUE(match_id, puuid)
);

CREATE TABLE champion_stats (
  id SERIAL PRIMARY KEY,
  champion_id INTEGER NOT NULL REFERENCES champions(champion_id),
  queue_id SMALLINT NOT NULL DEFAULT 450,
  patch VARCHAR(8),
  games_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  win_rate NUMERIC(5, 2),
  avg_kills NUMERIC(4, 2),
  avg_deaths NUMERIC(4, 2),
  avg_assists NUMERIC(4, 2),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(champion_id, queue_id, patch)
);

CREATE INDEX idx_participants_champion ON match_participants(champion_id);
CREATE INDEX idx_participants_queue ON match_participants(queue_id);
CREATE INDEX idx_participants_patch ON match_participants(patch);
CREATE INDEX idx_stats_winrate ON champion_stats(win_rate DESC);
