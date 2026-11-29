import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Business, CustomerFeedback, SessionSummary, TrainingSession } from '../shared/domain'

const day = 86_400_000
export interface SessionRecord {
  session: TrainingSession
  secret: string
  audioCalls: number
  responseCalls: number
  evaluationCalls: number
}

export class Store {
  private readonly db: DatabaseSync

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
    this.db = new DatabaseSync(path)
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 4000;
      PRAGMA secure_delete = ON;
      CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, business_id TEXT, started INTEGER, record TEXT);
      CREATE TABLE IF NOT EXISTS results (id TEXT PRIMARY KEY, business_id TEXT, date INTEGER, record TEXT);
      CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, business_id TEXT, date INTEGER, record TEXT);
    `)
  }

  prune(now = Date.now()) {
    this.db.prepare('DELETE FROM sessions WHERE started < ?').run(now - 7 * day)
    this.db.prepare('DELETE FROM results WHERE date < ?').run(now - 90 * day)
    this.db.prepare('DELETE FROM feedback WHERE date < ?').run(now - 90 * day)
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  }

  session(businessId: string, id: string) {
    const row = this.db.prepare('SELECT record FROM sessions WHERE business_id = ? AND id = ?').get(businessId, id)
    return row ? JSON.parse(String(row.record)) as SessionRecord : undefined
  }

  save(record: SessionRecord) {
    const { session } = record
    this.db.exec('BEGIN IMMEDIATE')
    try {
      this.db.prepare(`INSERT INTO sessions VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET record = excluded.record`)
        .run(session.id, session.businessId, session.startedAt, JSON.stringify(record))
      if (session.status === 'completed' && session.evaluation && session.completedAt) {
        const summary: SessionSummary = {
          id: session.id, score: session.evaluation.scoreTotal, missionId: session.missionId,
          date: session.completedAt, mode: 'live',
        }
        this.db.prepare('INSERT OR IGNORE INTO results VALUES (?, ?, ?, ?)')
          .run(session.id, session.businessId, session.completedAt, JSON.stringify(summary))
      }
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  saveFeedback(item: CustomerFeedback) {
    this.db.prepare('INSERT OR IGNORE INTO feedback VALUES (?, ?, ?, ?)')
      .run(item.requestId, item.businessId, item.createdAt, JSON.stringify(item))
  }

  sessions(business: Business) {
    return this.rows<SessionSummary>('results', business.id)
  }

  overview(business: Business) {
    return { business, sessions: this.sessions(business), feedback: this.rows<CustomerFeedback>('feedback', business.id) }
  }

  private rows<T>(table: 'results' | 'feedback', businessId: string) {
    return this.db.prepare(`SELECT record FROM ${table} WHERE business_id = ? ORDER BY date DESC`).all(businessId)
      .map(row => JSON.parse(String(row.record)) as T)
  }

  close() { this.db.close() }
}
