import type { DatabaseSync } from 'node:sqlite'
import type { Discovery } from '../src/discovery.ts'
const windows = new Map([
  ['Live', 120],
  ['12m', 720],
  ['1h', 3600],
  ['6h', 21600],
  ['24h', 86400],
])
export function historyStore(
  db: DatabaseSync,
  pathFor: (mint: string) => string | undefined,
) {
  db.function('foldSearch', { deterministic: true }, (value) =>
    String(value).toLowerCase(),
  )
  db.exec(
    'CREATE TABLE IF NOT EXISTS pump_history(mint TEXT PRIMARY KEY, created INTEGER, coin TEXT, path TEXT); CREATE INDEX IF NOT EXISTS pump_age ON pump_history(created DESC,mint)',
  )
  const save = db.prepare('INSERT OR IGNORE INTO pump_history VALUES(?,?,?,?)')
  let last: number | null = null
  return {
    path: (mint: string) =>
      db.prepare('SELECT path FROM pump_history WHERE mint=?').get(mint)
        ?.path as string | undefined,
    page(data: Discovery, query: Record<string, unknown>, now = Date.now()) {
      if (last !== data.updated) {
        db.prepare('DELETE FROM pump_history WHERE created<?').run(
          now - 86400000,
        )
        for (const coin of data.coins)
          if (coin.created >= now - 86400000)
            save.run(
              coin.mint,
              coin.created,
              JSON.stringify(coin),
              pathFor(coin.mint) ?? null,
            )
        last = data.updated
      }
      const range = windows.get(String(query.range)) ?? 120
      const q =
        typeof query.q === 'string'
          ? query.q.trim().replace(/^[$]/, '').slice(0, 128).toLowerCase()
          : ''
      const size = Math.max(
        12,
        Math.min(96, Math.floor(Number(query.limit) || 12)),
      )
      const rows = db
        .prepare(
          "SELECT coin FROM pump_history WHERE created BETWEEN ? AND ? AND (?='' OR EXISTS(SELECT 1 FROM json_each(coin) WHERE key IN ('name','symbol','mint','creator') AND instr(foldSearch(value),?)>0)) ORDER BY created DESC,mint LIMIT ?",
        )
        .all(now - range * 1000, now, q, q, size + 1)
      return {
        ...data,
        more: rows.length > size,
        coins: rows.slice(0, size).map((row) => JSON.parse(String(row.coin))),
      }
    },
  }
}
