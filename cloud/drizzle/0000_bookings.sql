CREATE TABLE bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner TEXT NOT NULL,
  day TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
  room INTEGER NOT NULL CHECK(room IN (0, 1)),
  seat TEXT NOT NULL,
  UNIQUE(day,slot,room,seat),
  UNIQUE(owner,day,slot)
);
