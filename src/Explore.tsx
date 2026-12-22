import { memo, useEffect, useState, useCallback, useRef } from 'react'
import { RefreshCw, Search, ArrowUpRight } from 'lucide-react'
import { api } from './state'
import { compact } from './model'
import type { CoinListing, Discovery } from './discovery'
import { PageHead, Empty, Switch } from './ui'
import { LocalMarkets } from './Markets'

const Card = memo(function Card({ coin: c }: { coin: CoinListing }) {
  const [attempt, retry] = useState(0)
  const date = new Date(c.created),
    age = Math.floor((Date.now() - c.created) / 1000)
  return (
    <a
      className="pumpCard"
      href={'https://pump.fun/coin/' + c.mint}
      target="_blank"
      rel="noopener noreferrer"
      title={c.name + ' · ' + c.mint}
    >
      <div className="art">
        {attempt < 2 && c.image ? (
          <img
            loading="lazy"
            decoding="async"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => retry((i) => i + 1)}
            src={c.image + (attempt ? '?gateway=backup' : '')}
          />
        ) : (
          <div className="noArt" title="Artwork unavailable">
            <b>{c.symbol.slice(0, 4)}</b>
            <small>Image unavailable</small>
          </div>
        )}
        <span>
          <ArrowUpRight />
        </span>
      </div>
      <div className="caption">
        <strong dir="auto">{c.name}</strong>
        <b dir="auto">${c.symbol}</b>
      </div>
      <div className="byline">
        <code title={c.creator}>{compact(c.creator)}</code>
        <time dateTime={date.toISOString()} title={date.toLocaleString()}>
          {age < 1
            ? 'Just now'
            : age < 60
              ? age + 's ago'
              : age < 3600
                ? Math.floor(age / 60) + 'm ago'
                : Math.floor(age / 3600) + 'h ago'}
        </time>
      </div>
      {c.marketCapUsd != null &&
        Number.isFinite(c.marketCapUsd) &&
        c.marketCapUsd > 0 && (
          <small>
            MC{' '}
            {c.marketCapUsd.toLocaleString('en-US', {
              style: 'currency',
              currency: 'USD',
            })}
          </small>
        )}
    </a>
  )
})
export function Explore() {
  const [source, select] = useState('Pump.fun')
  return (
    <>
      <div className="exploreHead">
        <PageHead
          title="Explore"
          desc={
            source === 'Pump.fun'
              ? 'New coins on Pump.fun, newest first.'
              : 'Creator profiles and activity on TIPLY.'
          }
        >
          <Switch
            options={['Pump.fun', 'TIPLY']}
            active={source}
            select={select}
            label="Source"
          />
        </PageHead>
      </div>
      {source === 'Pump.fun' ? <Live /> : <LocalMarkets />}
    </>
  )
}
function Live() {
  const [data, set] = useState<Discovery>(),
    [busy, spin] = useState(false),
    [q, search] = useState(''),
    [filter, choose] = useState('Live'),
    [limit, expand] = useState(12)
  const ref = useRef<AbortController | null>(null)
  const update = useCallback(async () => {
    if (document.hidden || ref.current) return
    const controller = new AbortController()
    ref.current = controller
    spin(true)
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const next = await api<Discovery>(
        'discovery?' +
          new URLSearchParams({ range: filter, q, limit: String(limit) }),
        undefined,
        controller.signal,
      )
      if (ref.current === controller) set(next)
    } catch {
      if (ref.current === controller)
        set((prev) => ({
          more: prev?.more,
          coins: prev?.coins || [],
          updated: prev?.updated || null,
          state: 'unavailable',
          retry: 12000,
        }))
    } finally {
      clearTimeout(timeout)
      if (ref.current === controller) {
        ref.current = null
        spin(false)
      }
    }
  }, [filter, q, limit])
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) void update()
    }
    const initial = setTimeout(visible, 180)
    const timer = setInterval(visible, 12000)
    document.addEventListener('visibilitychange', visible)
    return () => {
      clearTimeout(initial)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', visible)
      ref.current?.abort()
      ref.current = null
    }
  }, [update])
  const items = data?.coins
  const bad = data?.state === 'unavailable' || data?.state === 'limited'
  return (
    <section className="discovery">
      <div className="discoverTools">
        <label className="searchfield">
          <Search />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              set(undefined)
              search(e.target.value)
              expand(12)
            }}
            aria-label="Search Pump.fun"
            placeholder="Name, ticker, mint or creator"
          />
        </label>
        <Switch
          options={['Live', '12m', '1h', '6h', '24h']}
          active={filter}
          select={(v) => {
            if (v !== filter) {
              set(undefined)
              choose(v)
              expand(12)
            }
          }}
          label="Launch age"
        />
        <button
          aria-label="Refresh Pump.fun"
          title="Refresh Pump.fun"
          disabled={busy}
          className="icon"
          onClick={update}
        >
          <RefreshCw className={busy ? 'spin' : ''} />
        </button>
      </div>
      <div className="sync" role="status">
        <i
          className={'dot ' + (data?.state === 'ready' && !bad ? 'green' : '')}
        />
        {bad
          ? data.state === 'limited'
            ? 'Rate limited · retrying'
            : 'Feed unavailable · retrying'
          : busy
            ? 'Refreshing…'
            : data?.state === 'partial'
              ? 'Partial · 12s'
              : 'Auto-refresh · 12s'}
        <span>
          {data?.updated &&
            (bad ? 'Last successful update ' : 'Updated ') +
              new Date(data.updated).toLocaleTimeString()}
        </span>
      </div>
      <p className="micro">
        Observed launches ·{' '}
        {filter === 'Live' ? 'Last 2 minutes' : 'Last ' + filter} · Sampled feed
      </p>
      {!data ? (
        <div className="coinGrid" role="status" aria-label="Loading launches">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="art skeleton" key={i} />
          ))}
        </div>
      ) : items?.length ? (
        <div className="coinGrid">
          {items.map((c) => (
            <Card key={c.mint} coin={c} />
          ))}
        </div>
      ) : (
        <Empty
          title={bad ? 'Pump.fun is unavailable' : 'No matching launches'}
          desc={
            bad
              ? 'We’ll retry automatically.'
              : 'Try another search or a wider time range.'
          }
        />
      )}
      {bad && (
        <button disabled={busy} onClick={update}>
          Retry now
        </button>
      )}
      {data?.more && (
        <div className="more">
          {limit < 96 ? (
            <button disabled={busy} onClick={() => expand(limit + 12)}>
              Load more
            </button>
          ) : (
            <small>
              Showing the latest 96 matches. Refine your search to find earlier
              launches.
            </small>
          )}
        </div>
      )}
    </section>
  )
}
