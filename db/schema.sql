-- LL platform: ร่างโครงสร้างข้อมูล v3 (หลายภาษา) (ยังไม่ได้ใช้ในแอป)
PRAGMA foreign_keys = ON;

-- ================= แกนบริการกลาง (ทุกโปรเจกต์ใช้) =================
CREATE TABLE language (                    -- รหัสภาษาตาม BCP 47
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,                      -- ชื่อในภาษาของตัวเอง
  active INTEGER NOT NULL DEFAULT 1
);
INSERT INTO language(code,name) VALUES ('th','ไทย'),('en','English');

CREATE TABLE project (                     -- ผู้ใช้บริการ: LL, ebook, เพจ ฯลฯ
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  ui_lang TEXT NOT NULL DEFAULT 'th' REFERENCES language(code),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE api_client (                  -- กุญแจเรียกใช้ของแต่ละโปรเจกต์
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES project(id),
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,           -- เก็บแค่ค่าแฮช
  revoked_at TEXT
);

CREATE TABLE provider (                    -- engine และ AI ภายนอก
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,               -- voicestudio, elevenlabs, meta-ai
  kind TEXT NOT NULL CHECK (kind IN ('tts','stt','image','video','music','sfx')),
  mode TEXT NOT NULL CHECK (mode IN ('api','browser','manual')),
  max_seconds REAL,
  daily_limit INTEGER
);

CREATE TABLE voice (
  id INTEGER PRIMARY KEY,
  project_id INTEGER REFERENCES project(id), -- ว่าง = ใช้ร่วมกันได้
  provider_id INTEGER NOT NULL REFERENCES provider(id),
  name TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'th' REFERENCES language(code),
  profile_id TEXT NOT NULL,
  options TEXT NOT NULL DEFAULT '{}',      -- speed, effect, lufs (JSON) ห้ามเก็บคีย์
  UNIQUE (project_id, name)
);

CREATE TABLE asset (                       -- ทุกไฟล์: เสียง ภาพ คลิป เพลง ไฟล์รวม
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES project(id),
  kind TEXT NOT NULL CHECK (kind IN ('voice','image','video','music','sfx','document')),
  file TEXT NOT NULL UNIQUE,
  width INTEGER, height INTEGER, seconds REAL,
  origin TEXT NOT NULL DEFAULT '',         -- ที่มา / สัญญาอนุญาต
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE task (                        -- คิวกลาง: ทุกงานที่สั่งบริการ
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES project(id),
  provider_id INTEGER REFERENCES provider(id), -- ว่าง = แอปทำเอง (ตัดต่อ)
  service TEXT NOT NULL CHECK (service IN ('tts','stt','image','video','music','sfx','render')),
  input TEXT NOT NULL,                     -- ข้อความ/prompt/ค่า (JSON)
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','done','failed','cancelled')),
  priority INTEGER NOT NULL DEFAULT 0,
  asset_id INTEGER REFERENCES asset(id),   -- ผลลัพธ์
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);

CREATE TABLE usage (                       -- token และเครดิต แยกตามโปรเจกต์
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES project(id),
  task_id INTEGER REFERENCES task(id),
  step TEXT NOT NULL,
  source TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  session_id TEXT NOT NULL DEFAULT '',
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  credits REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE say_rule (
  id INTEGER PRIMARY KEY,
  project_id INTEGER REFERENCES project(id), -- ว่าง = ใช้ทุกโปรเจกต์
  lang TEXT NOT NULL REFERENCES language(code),
  written TEXT NOT NULL,
  spoken TEXT NOT NULL
);

-- ================= โมดูลเรื่อง (LL และโปรเจกต์เล่าเรื่องอื่น) =================
CREATE TABLE story (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES project(id),
  code TEXT NOT NULL,
  source_lang TEXT NOT NULL DEFAULT 'th' REFERENCES language(code),
  style TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (project_id, code)
);

CREATE TABLE story_lang (                  -- ข้อมูลเรื่องแยกภาษา
  story_id INTEGER NOT NULL REFERENCES story(id),
  lang TEXT NOT NULL REFERENCES language(code),
  title TEXT NOT NULL,
  synopsis TEXT NOT NULL DEFAULT '',
  narrator_voice_id INTEGER REFERENCES voice(id),
  PRIMARY KEY (story_id, lang)
);

CREATE TABLE character (
  id INTEGER PRIMARY KEY,
  story_id INTEGER NOT NULL REFERENCES story(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  voice_id INTEGER REFERENCES voice(id),
  UNIQUE (story_id, name)
);

CREATE TABLE character_ref (
  character_id INTEGER NOT NULL REFERENCES character(id),
  asset_id INTEGER NOT NULL REFERENCES asset(id),
  PRIMARY KEY (character_id, asset_id)
);

CREATE TABLE episode (
  id INTEGER PRIMARY KEY,
  story_id INTEGER NOT NULL REFERENCES story(id),
  no INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  UNIQUE (story_id, no)
);

CREATE TABLE scene (
  id INTEGER PRIMARY KEY,
  episode_id INTEGER NOT NULL REFERENCES episode(id),
  no INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  UNIQUE (episode_id, no),
  UNIQUE (id, episode_id)
);

CREATE TABLE segment (                     -- โครงท่อน ใช้ร่วมทุกภาษา
  id INTEGER PRIMARY KEY,
  episode_id INTEGER NOT NULL REFERENCES episode(id),
  scene_id INTEGER,
  no INTEGER NOT NULL,
  speaker_id INTEGER REFERENCES character(id),
  UNIQUE (episode_id, no),
  FOREIGN KEY (scene_id, episode_id) REFERENCES scene(id, episode_id)
);

CREATE TABLE segment_lang (                -- บท เสียง และการอนุมัติ แยกภาษา
  segment_id INTEGER NOT NULL REFERENCES segment(id),
  lang TEXT NOT NULL REFERENCES language(code),
  text TEXT NOT NULL,
  say TEXT NOT NULL,
  pause_ms INTEGER NOT NULL DEFAULT 440,
  status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting','approved','fix','redone')),
  note TEXT NOT NULL DEFAULT '',
  current_take_id INTEGER,
  approved_at TEXT,
  PRIMARY KEY (segment_id, lang),
  FOREIGN KEY (current_take_id, segment_id, lang) REFERENCES take(id, segment_id, lang)
);

CREATE TABLE take (
  id INTEGER PRIMARY KEY,
  segment_id INTEGER NOT NULL,
  lang TEXT NOT NULL,
  asset_id INTEGER NOT NULL REFERENCES asset(id),
  task_id INTEGER REFERENCES task(id),     -- ว่าง = นำเข้า
  voice_id INTEGER NOT NULL REFERENCES voice(id),
  say TEXT NOT NULL,
  seed INTEGER,
  heard TEXT,
  errors INTEGER,
  UNIQUE (id, segment_id, lang),
  FOREIGN KEY (segment_id, lang) REFERENCES segment_lang(segment_id, lang)
);

CREATE TABLE shot (
  id INTEGER PRIMARY KEY,
  episode_id INTEGER NOT NULL REFERENCES episode(id),
  no INTEGER NOT NULL,
  first_segment_no INTEGER NOT NULL,
  last_segment_no INTEGER NOT NULL CHECK (last_segment_no >= first_segment_no),
  prompt TEXT NOT NULL DEFAULT '',
  motion TEXT NOT NULL DEFAULT 'still' CHECK (motion IN ('still','pan_zoom','video')),
  UNIQUE (episode_id, no)
);

CREATE TABLE shot_media (                  -- ผลงานของช็อต และการอนุมัติ
  shot_id INTEGER NOT NULL REFERENCES shot(id),
  task_id INTEGER NOT NULL REFERENCES task(id),
  orientation TEXT NOT NULL CHECK (orientation IN ('horizontal','vertical')),
  part INTEGER NOT NULL DEFAULT 1,
  review TEXT NOT NULL DEFAULT 'waiting' CHECK (review IN ('waiting','approved','rejected')),
  note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (shot_id, task_id)
);

CREATE TABLE audio_cue (
  id INTEGER PRIMARY KEY,
  episode_id INTEGER NOT NULL REFERENCES episode(id),
  asset_id INTEGER NOT NULL REFERENCES asset(id),
  segment_no INTEGER NOT NULL,
  offset_ms INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  volume_db REAL NOT NULL DEFAULT -18
);

CREATE TABLE render (                      -- เสียงรวมและวิดีโอที่ตัดแล้ว
  id INTEGER PRIMARY KEY,
  episode_id INTEGER NOT NULL REFERENCES episode(id),
  asset_id INTEGER NOT NULL REFERENCES asset(id),
  lang TEXT NOT NULL REFERENCES language(code),
  orientation TEXT CHECK (orientation IN ('horizontal','vertical')), -- ว่าง = เสียงล้วน
  first_segment_no INTEGER NOT NULL,
  last_segment_no INTEGER NOT NULL,
  burn_subtitle INTEGER NOT NULL DEFAULT 0,
  draft INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX task_queue ON task(status, priority DESC, id);
