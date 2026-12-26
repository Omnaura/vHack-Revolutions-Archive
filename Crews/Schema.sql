PRAGMA foreign_keys = ON;
PRAGMA user_version = 1;
CREATE TABLE snapshot(key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE crews(
 crew_id INTEGER PRIMARY KEY, name TEXT NOT NULL, initial TEXT NOT NULL, list_rank INTEGER UNIQUE,
 panel_rank TEXT, score_display TEXT, reward_display TEXT, registration_days INTEGER,
 members INTEGER, capacity INTEGER, via TEXT NOT NULL, coverage TEXT NOT NULL, observed_at TEXT NOT NULL,
 UNIQUE(name, initial), CHECK(members IS NULL OR members BETWEEN 0 AND capacity)
);
CREATE TABLE users(
 username TEXT PRIMARY KEY COLLATE BINARY, registration_days INTEGER, level INTEGER,
 prestige INTEGER, status TEXT, league TEXT, distinction TEXT, nametag TEXT,
 profile_observed_at TEXT, review TEXT
) WITHOUT ROWID;
CREATE TABLE memberships(
 username TEXT PRIMARY KEY REFERENCES users(username),
 crew_id INTEGER NOT NULL REFERENCES crews, position TEXT, member_days INTEGER,
 roster_order INTEGER NOT NULL, observed_at TEXT NOT NULL, UNIQUE(crew_id,roster_order)
) WITHOUT ROWID;
CREATE TABLE cards(
 card_id INTEGER PRIMARY KEY, name TEXT NOT NULL, rarity TEXT NOT NULL, series TEXT NOT NULL,
 supply_limit INTEGER, effect TEXT, image TEXT NOT NULL, displayed_min TEXT, displayed_max TEXT,
 observed_at TEXT, list_may_be_capped INTEGER NOT NULL, has_chart INTEGER NOT NULL
);
CREATE TABLE copies(
 card_id INTEGER NOT NULL REFERENCES cards, serial INTEGER NOT NULL,
 username TEXT REFERENCES users(username), other_label TEXT,
 displayed_reference TEXT UNIQUE, source TEXT NOT NULL CHECK(source IN ('list','header')),
 observed_at TEXT NOT NULL, PRIMARY KEY(card_id,serial),
 CHECK((username IS NULL) <> (other_label IS NULL)),
 CHECK(other_label IS NULL OR other_label IN ('null','vHack_System'))
) WITHOUT ROWID;
CREATE INDEX by_owner ON copies(username,card_id,serial);
CREATE INDEX by_crew ON memberships(crew_id,username);
CREATE INDEX by_rarity ON cards(rarity,series);
CREATE VIEW user_nfts AS
 SELECT p.username, p.card_id, n.name, n.rarity, n.series, p.serial, p.displayed_reference,
        p.source, p.observed_at, n.image, n.effect
 FROM copies p JOIN cards n USING(card_id) WHERE p.username IS NOT NULL;
CREATE VIEW user_summary AS
 SELECT u.username, m.crew_id, c.name AS crew, c.initial, m.position, m.member_days,
        u.registration_days, u.level, u.prestige, u.status, u.league, u.distinction,
        u.nametag, u.profile_observed_at, u.review,
        count(p.card_id) AS copies, count(DISTINCT p.card_id) AS designs,
        sum(CASE WHEN p.source='header' THEN 1 ELSE 0 END) AS header_only
 FROM users u LEFT JOIN memberships m USING(username) LEFT JOIN crews c USING(crew_id)
 LEFT JOIN copies p USING(username) GROUP BY u.username;
CREATE VIEW crew_summary AS
 SELECT c.*,count(DISTINCT p.username) AS linked_members,
        CASE WHEN c.members IS NOT NULL THEN count(p.card_id) END AS copies,
        CASE WHEN c.members IS NOT NULL THEN count(DISTINCT p.card_id) END AS designs
 FROM crews c LEFT JOIN memberships m USING(crew_id) LEFT JOIN copies p USING(username)
 GROUP BY c.crew_id;
