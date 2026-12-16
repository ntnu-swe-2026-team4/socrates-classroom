CREATE TABLE teacher_groups (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  strategy   TEXT NOT NULL CHECK (strategy IN ('order')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, name),
  UNIQUE (id, user_id)
);
CREATE INDEX teacher_groups_user ON teacher_groups(user_id, sort_order);

CREATE TABLE teacher_group_members (
  group_id    TEXT NOT NULL,
  user_id     TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  model       TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (group_id, provider_id, model),
  FOREIGN KEY (group_id, user_id) REFERENCES teacher_groups(id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, provider_id, model) REFERENCES teacher_key_models(user_id, provider_id, model) ON DELETE CASCADE
);
CREATE INDEX teacher_group_members_order ON teacher_group_members(group_id, sort_order);
CREATE INDEX teacher_group_members_model ON teacher_group_members(user_id, provider_id, model);

CREATE TABLE teacher_group_bindings (
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  traffic_class TEXT NOT NULL CHECK (traffic_class IN ('interactive', 'judgment', 'batch')),
  group_id      TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  PRIMARY KEY (user_id, traffic_class),
  FOREIGN KEY (group_id, user_id) REFERENCES teacher_groups(id, user_id) ON DELETE CASCADE
);

INSERT INTO teacher_groups (id, user_id, name, strategy, sort_order, created_at, updated_at)
SELECT 'tg-' || user_id, user_id, 'default', 'order', 0, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM (SELECT DISTINCT user_id FROM teacher_key_models);

INSERT INTO teacher_group_members (group_id, user_id, provider_id, model, sort_order)
SELECT 'tg-' || m.user_id, m.user_id, m.provider_id, m.model,
       ROW_NUMBER() OVER (PARTITION BY m.user_id ORDER BY k.sort_order, m.sort_order, m.provider_id, m.model) - 1
FROM teacher_key_models m
JOIN teacher_keys k ON k.user_id = m.user_id AND k.provider_id = m.provider_id
WHERE k.disabled_at IS NULL;
