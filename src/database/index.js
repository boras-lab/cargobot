const fs = require('fs-extra');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { DateTime } = require('luxon');

let db;

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(error) {
      if (error) return reject(error);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) return reject(error);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) return reject(error);
      resolve(rows);
    });
  });
}

function exec(sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

async function initDatabase(config) {
  await fs.ensureDir(path.dirname(config.database.path));

  db = new sqlite3.Database(config.database.path);
  await run('PRAGMA foreign_keys = ON');

  const schemaPath = path.join(config.rootDir, 'src', 'database', 'schema.sql');
  const schema = await fs.readFile(schemaPath, 'utf8');
  await exec(schema);

  return db;
}

function nowPair(timezone) {
  const utc = DateTime.utc();
  const local = utc.setZone(timezone);
  return { utc, local };
}

async function insertCargoEvent(event) {
  const result = await run(
    `INSERT INTO cargo_events (
      message_id, chat_id, author_id, author_name, source, language,
      original_text, recognized_text, action, quantity, unit, item,
      created_at_utc, created_at_local, date_local, time_local, timezone
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      event.messageId || null,
      event.chatId,
      event.authorId || null,
      event.authorName || null,
      event.source,
      event.language,
      event.originalText || null,
      event.recognizedText || null,
      event.action,
      event.quantity,
      event.unit,
      event.item,
      event.createdAtUtc,
      event.createdAtLocal,
      event.dateLocal,
      event.timeLocal,
      event.timezone,
    ]
  );

  return result.lastID;
}

async function insertVoiceTranscription(record) {
  const result = await run(
    `INSERT INTO voice_transcriptions (
      event_id, message_id, chat_id, author_id, audio_path, language,
      text, confidence, raw_json, created_at_utc, created_at_local
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.eventId || null,
      record.messageId || null,
      record.chatId || null,
      record.authorId || null,
      record.audioPath || null,
      record.language || null,
      record.text || null,
      record.confidence ?? null,
      record.rawJson ? JSON.stringify(record.rawJson) : null,
      record.createdAtUtc,
      record.createdAtLocal,
    ]
  );

  return result.lastID;
}

async function insertDailyReport(record) {
  const result = await run(
    `INSERT INTO daily_reports (
      date_local, language, report_text, event_count,
      sent_at_utc, sent_at_local, trigger
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      record.dateLocal,
      record.language,
      record.reportText,
      record.eventCount || 0,
      record.sentAtUtc,
      record.sentAtLocal,
      record.trigger,
    ]
  );

  return result.lastID;
}

async function getCargoEventById(id) {
  return get('SELECT * FROM cargo_events WHERE id = ?', [id]);
}

async function softDeleteCargoEvent(id, deletedBy, reason, timezone) {
  const { local } = nowPair(timezone);
  const result = await run(
    `UPDATE cargo_events
     SET status = 'deleted', deleted_at_local = ?, deleted_by = ?, delete_reason = ?
     WHERE id = ? AND status = 'active'`,
    [local.toISO(), deletedBy || null, reason || null, id]
  );
  return result.changes;
}

async function getCargoEventsByDate(dateLocal, chatId, includeDeleted = false) {
  const statusFilter = includeDeleted ? '' : "AND status = 'active'";
  return all(
    `SELECT * FROM cargo_events
     WHERE date_local = ? AND chat_id = ? ${statusFilter}
     ORDER BY time_local ASC, id ASC`,
    [dateLocal, chatId]
  );
}

async function getCargoEventsByMonth(yearMonth, chatId, includeDeleted = false) {
  const statusFilter = includeDeleted ? '' : "AND status = 'active'";
  return all(
    `SELECT * FROM cargo_events
     WHERE date_local LIKE ? AND chat_id = ? ${statusFilter}
     ORDER BY date_local ASC, time_local ASC, id ASC`,
    [`${yearMonth}-%`, chatId]
  );
}

async function getEventCountToday(dateLocal, chatId) {
  const row = await get(
    `SELECT COUNT(*) AS count FROM cargo_events
     WHERE date_local = ? AND chat_id = ? AND status = 'active'`,
    [dateLocal, chatId]
  );
  return row ? row.count : 0;
}

async function getLastEventTime(dateLocal, chatId) {
  const row = await get(
    `SELECT time_local FROM cargo_events
     WHERE date_local = ? AND chat_id = ? AND status = 'active'
     ORDER BY time_local DESC, id DESC
     LIMIT 1`,
    [dateLocal, chatId]
  );
  return row ? row.time_local : null;
}

async function getStatsByDate(dateLocal, chatId) {
  const rows = await all(
    `SELECT action, item, unit, SUM(quantity) AS total_quantity, COUNT(*) AS count
     FROM cargo_events
     WHERE date_local = ? AND chat_id = ? AND status = 'active'
     GROUP BY action, item, unit
     ORDER BY action ASC, item ASC`,
    [dateLocal, chatId]
  );
  return rows;
}

async function getActiveChatsToday(dateLocal) {
  const rows = await all(
    `SELECT DISTINCT chat_id FROM cargo_events
     WHERE date_local = ? AND status = 'active'`,
    [dateLocal]
  );
  return rows.map((r) => r.chat_id);
}

async function getLastActiveEventByUser(dateLocal, chatId, authorId) {
  return get(
    `SELECT * FROM cargo_events
     WHERE date_local = ? AND chat_id = ? AND author_id = ? AND status = 'active'
     ORDER BY time_local DESC, id DESC
     LIMIT 1`,
    [dateLocal, chatId, authorId]
  );
}

async function closeDatabase() {
  if (!db) return;
  await new Promise((resolve, reject) => {
    db.close((error) => (error ? reject(error) : resolve()));
  });
  db = null;
}

module.exports = {
  initDatabase,
  insertCargoEvent,
  insertVoiceTranscription,
  insertDailyReport,
  getCargoEventById,
  softDeleteCargoEvent,
  getCargoEventsByDate,
  getCargoEventsByMonth,
  getEventCountToday,
  getLastEventTime,
  getStatsByDate,
  getActiveChatsToday,
  getLastActiveEventByUser,
  closeDatabase,
  nowPair,
};
