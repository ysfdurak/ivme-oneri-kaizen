-- Her girişte süresi geçmiş oturumlar silinir (DELETE FROM sessions WHERE expires<?); dizinsiz tam tarama yapıyordu.
-- lib/server.ts ensureBaseSchema aynı dizini IF NOT EXISTS ile kurar (göç uygulanmamış veritabanı için).
CREATE INDEX IF NOT EXISTS `sessions_expires` ON `sessions` (`expires`);
