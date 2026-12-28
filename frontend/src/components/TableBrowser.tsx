import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Search, ChevronRight, Loader2 } from 'lucide-react'
import { browse, cleanTitle, search, tableRef, type Lang, type SearchHit } from '../lib/pxweb'
import { shortDate } from '../lib/dates'
import type { DbNode } from '../types'

/** Searches offered under the empty search box, to show what it understands. */
const EXAMPLES = ['Population', 'Wages', 'Electricity', 'CO2']

interface Props {
  lang: Lang
  /** A table was chosen: its reference ("vaerak/11ra.px") and display title. */
  onSelect: (ref: string, title: string) => void
  /** Shown above the subject list at the top level, when not searching. */
  home?: ReactNode
}

/**
 * Two ways to reach a table: browse the StatFin subject tree, or full-text
 * search. Search wins when there's a query; otherwise we show the current
 * folder with a breadcrumb back up. App keeps this mounted while a table is
 * open, so "back to tables" returns to the same search or folder.
 */
function TableBrowser({ lang, onSelect, home }: Props) {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [crumbs, setCrumbs] = useState<{ id: string; text: string }[]>([])
  const [nodes, setNodes] = useState<DbNode[]>([])
  const [hits, setHits] = useState<SearchHit[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const path = useMemo(() => crumbs.map((c) => c.id).join('/'), [crumbs])

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  // Browse the current folder (only when not searching).
  useEffect(() => {
    if (debounced) return
    let cancelled = false
    setLoading(true)
    setError(null)
    browse(lang, path)
      .then((n) => !cancelled && setNodes(n))
      .catch((e) => !cancelled && setError(String(e.message ?? e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [lang, path, debounced])

  // Run search.
  useEffect(() => {
    if (!debounced) {
      setHits([])
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    search(lang, debounced)
      .then((h) => !cancelled && setHits(h))
      .catch((e) => !cancelled && setError(String(e.message ?? e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [lang, debounced])

  function openNode(n: DbNode) {
    if (n.type === 'l') {
      setCrumbs((c) => [...c, { id: n.id, text: n.text }])
    } else {
      onSelect(tableRef(path, n.id), cleanTitle(n.text))
    }
  }

  return (
    <div className="browser">
      <div className="browser-search">
        <Search size={22} />
        <input
          value={query}
          placeholder="Search Finland’s statistics"
          aria-label="Search tables"
          onChange={(e) => setQuery(e.target.value)}
        />
        {loading && <Loader2 size={18} className="spin" />}
      </div>

      {!debounced && crumbs.length === 0 && home && (
        <>
          <div className="examples">
            Try
            {EXAMPLES.map((t) => (
              <button key={t} onClick={() => setQuery(t)}>
                {t}
              </button>
            ))}
          </div>
          {home}
          <h3 className="section-title">Browse all subjects</h3>
        </>
      )}

      {!debounced && (crumbs.length > 0 || !home) && (
        <div className="crumbs">
          <button onClick={() => setCrumbs([])}>StatFin</button>
          {crumbs.map((c, i) => (
            <span key={c.id}>
              <ChevronRight size={13} />
              <button onClick={() => setCrumbs((cc) => cc.slice(0, i + 1))}>{c.text}</button>
            </span>
          ))}
        </div>
      )}

      {error && <div className="error-row">{error}</div>}

      <ul className={!debounced && home && crumbs.length === 0 ? 'node-list node-columns' : 'node-list'}>
        {debounced
          ? hits.map((h) => (
              <li key={h.path + h.id}>
                <button onClick={() => onSelect(tableRef(h.path, h.id), cleanTitle(h.title))}>
                  <span className="node-text">{cleanTitle(h.title)}</span>
                  {h.published && <span className="node-date">updated {shortDate(h.published)}</span>}
                </button>
              </li>
            ))
          : nodes.map((n) => (
              <li key={n.id}>
                <button onClick={() => openNode(n)}>
                  <span className="node-text">{cleanTitle(n.text)}</span>
                  {n.type === 't' && n.updated && <span className="node-date">updated {shortDate(n.updated)}</span>}
                  {n.type === 'l' && <ChevronRight size={15} className="node-chev" />}
                </button>
              </li>
            ))}
        {!loading && debounced && hits.length === 0 && (
          <li className="node-empty">No tables match “{debounced}”.</li>
        )}
      </ul>
    </div>
  )
}

export default TableBrowser
