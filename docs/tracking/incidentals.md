# Incidentals

What a session saw in passing on another feature's screens; the spec
author reads their feature's rows at RUNBOOK step 3 and the row is deleted
when the spec absorbs it.

| Feature | Screen | Seen | Date | Evidence |
|---|---|---|---|---|
| U21 Submission wizard | "Begin Submission" while someone else's Native XML import runs, an install on MySQL 8.0 or MariaDB 10.11, OJS `main`, the fix of U41 A36 applied | With that fix in, the submission and its contributor are stored at once, but saving the title waits on the import in the same way and ends in a server error after 50 seconds. A second cause: `EntityUpdate::updateSettings()` (lib/pkp `classes/core/traits/EntityUpdate.php`) runs a `DELETE` on the settings table that may match no row, which locks the end of the index until the import's transaction ends. With the `DELETE` guarded too, the wizard opened in about 2 seconds on both databases. The code is also in 3.5 and 3.4, not walked there, and every entity's settings go through it. Not on PostgreSQL | 2026-12-22 | Issue reporter hk1222c, `docs/issues/U41-A36-add-contributor-fails-during-native-import.md` "What goes with it", its kept `walk.js` mode `begin` |
