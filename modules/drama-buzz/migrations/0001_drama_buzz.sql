-- 短剧热议榜：从「全网讨论」算出什么剧在被讨论、哪些在快速升温。
-- 不依赖任何平台的私有榜单，指标全部来自本站已采集的公开报道。
-- 与引擎表无外键：这是本站自己的数据（模块 modules/drama-buzz/），前缀 buzz_ 避免冲突。

-- 剧目主表：一个剧名一行。identity 是剧名规范化后的稳定键，跨天对得上。
CREATE TABLE IF NOT EXISTS buzz_dramas (
  id                text PRIMARY KEY,             -- 规范化剧名的稳定哈希
  title             text NOT NULL,                -- 展示用剧名（取出现最多的写法）
  aliases           text[] NOT NULL DEFAULT '{}', -- 同一部剧的不同写法
  first_seen_on     date NOT NULL,                -- 第一次进入榜单的日期
  last_seen_on      date NOT NULL,
  -- 最近一次计算出的指标（便于直接读，不必回表算）
  mentions          integer NOT NULL DEFAULT 0,   -- 近 7 天报道篇数
  sources           integer NOT NULL DEFAULT 0,   -- 近 7 天独立信源数
  prev_mentions     integer NOT NULL DEFAULT 0,   -- 前一个 7 天窗口的篇数
  growth            numeric,                      -- 增幅百分比；前一窗口为 0 时留空
  score             numeric NOT NULL DEFAULT 0,   -- 热议得分
  computed_at       timestamptz NOT NULL DEFAULT now(),
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- 每日快照：同一部剧、同一天只有一行，用于跨天看趋势。
CREATE TABLE IF NOT EXISTS buzz_snapshots (
  drama_id          text NOT NULL REFERENCES buzz_dramas(id) ON DELETE CASCADE,
  captured_on       date NOT NULL,
  mentions          integer NOT NULL DEFAULT 0,
  sources           integer NOT NULL DEFAULT 0,
  prev_mentions     integer NOT NULL DEFAULT 0,
  growth            numeric,
  score             numeric NOT NULL DEFAULT 0,
  hot_rank          integer,                      -- 热议榜名次（不在榜则为空）
  rising_rank       integer,                      -- 飙升榜名次
  captured_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (drama_id, captured_on)
);

CREATE INDEX IF NOT EXISTS buzz_snapshots_day_idx ON buzz_snapshots (captured_on DESC, hot_rank);
CREATE INDEX IF NOT EXISTS buzz_snapshots_rising_idx ON buzz_snapshots (captured_on DESC, rising_rank);

-- 这部剧被哪些报道提到（证据链，页面上可逐条点开原文）。
CREATE TABLE IF NOT EXISTS buzz_mentions (
  drama_id          text NOT NULL REFERENCES buzz_dramas(id) ON DELETE CASCADE,
  article_id        text NOT NULL,
  source_id         text NOT NULL,
  source_name       text,
  title             text,
  url               text,
  published_at      timestamptz,
  PRIMARY KEY (drama_id, article_id)
);

CREATE INDEX IF NOT EXISTS buzz_mentions_drama_idx ON buzz_mentions (drama_id, published_at DESC);

-- 拆解缓存：按输入指纹判断是否要重新生成（模型调用有成本）。
CREATE TABLE IF NOT EXISTS buzz_breakdowns (
  drama_id          text PRIMARY KEY REFERENCES buzz_dramas(id) ON DELETE CASCADE,
  fingerprint       text NOT NULL,
  model             text,
  verdict           text,
  hooks             jsonb NOT NULL DEFAULT '[]',
  formula           jsonb NOT NULL DEFAULT '[]',
  audience          jsonb NOT NULL DEFAULT '[]',
  risks             text,
  raw               jsonb,
  prompt_version    text,
  generated_at      timestamptz NOT NULL DEFAULT now()
);