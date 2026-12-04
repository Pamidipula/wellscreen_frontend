import { useState } from 'react'
import { useLang } from '../i18n/LanguageContext'

// Shared cursor-following tooltip. Tooltips enhance — every value is also
// reachable from a direct label or the panel's table view.
function useTip() {
  const [tip, setTip] = useState(null)
  return {
    tip,
    bind: (text) => ({
      onMouseEnter: (e) => setTip({ x: e.clientX, y: e.clientY, text }),
      onMouseMove: (e) => setTip((p) => (p ? { ...p, x: e.clientX, y: e.clientY } : p)),
      onMouseLeave: () => setTip(null),
      onFocus: (e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setTip({ x: r.left + r.width / 2, y: r.top, text })
      },
      onBlur: () => setTip(null),
      tabIndex: 0,
    }),
  }
}

function Tip({ tip }) {
  if (!tip) return null
  return (
    <div className="viz-tip" style={{ left: tip.x + 14, top: tip.y + 14 }}>
      {tip.text}
    </div>
  )
}

/**
 * Card wrapper: title, optional note, the chart, and a table-view twin so no
 * value is reachable only through colour or hover.
 */
export function ChartPanel({ title, note, columns, rows, children }) {
  const [asTable, setAsTable] = useState(false)
  const { t } = useLang()

  return (
    <section className="panel viz-panel kpi-viz">
      <div className="viz-head">
        <div>
          <h3 className="viz-title">{title}</h3>
          {note && <p className="viz-note">{note}</p>}
        </div>
        <button
          type="button"
          className="viz-toggle"
          onClick={() => setAsTable((v) => !v)}
        >
          {asTable ? t('Chart') : t('Table')}
        </button>
      </div>

      {asTable ? (
        <div className="table-wrap">
          <table className="data-table viz-table">
            <thead>
              <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => <td key={j}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </section>
  )
}

/**
 * Horizontal bars for magnitude across categories. One hue by default; a row
 * may carry a status tone, which always ships with its own label so colour is
 * never the only signal.
 */
export function BarList({ items, unit }) {
  const { tip, bind } = useTip()
  const max = Math.max(1, ...items.map((i) => i.value))

  return (
    <div className="viz-bars">
      {items.map((item) => (
        <div
          key={item.label}
          className="viz-bar-row"
          {...bind(`${item.label}: ${item.value}${unit ? ` ${unit}` : ''}${item.share != null ? ` (${Math.round(item.share)}%)` : ''}`)}
        >
          <span className="viz-bar-label">
            {item.tone && <span className={`viz-dot viz-dot-${item.tone}`} aria-hidden="true" />}
            {item.label}
          </span>
          <span className="viz-bar-track">
            <span
              className={`viz-bar-fill${item.tone ? ` viz-fill-${item.tone}` : ''}`}
              style={{
                width: `${(item.value / max) * 100}%`,
                ...(item.color ? { background: item.color } : null),
              }}
            />
          </span>
          <span className="viz-bar-value">{item.value}</span>
        </div>
      ))}
      <Tip tip={tip} />
    </div>
  )
}

/**
 * Column chart over a continuous date window. Empty days are kept so the time
 * axis doesn't imply the clinic ran every day. Only the peak is direct-labelled.
 */
export function ColumnChart({ points, valueLabel }) {
  const { tip, bind } = useTip()
  const max = Math.max(1, ...points.map((p) => p.value))
  // De-duplicate: a small max (1 or 2) would otherwise repeat a tick value.
  const ticks = [...new Set([max, Math.round(max / 2), 0])]
  // Headroom above the tallest column so its value label isn't clipped by the
  // plot edge. Ticks and gridlines use the same scale, so they stay aligned.
  const scaleMax = max * 1.15
  const at = (v) => `${(v / scaleMax) * 100}%`

  return (
    <div className="viz-columns">
      <div className="viz-col-axis">
        {ticks.map((v) => <span key={v} style={{ bottom: at(v) }}>{v}</span>)}
      </div>

      <div className="viz-col-plot">
        {/* The zero line is the plot's own baseline border, so skip it here. */}
        {ticks.filter((v) => v > 0).map((v) => (
          <span key={v} className="viz-gridline" style={{ bottom: at(v) }} />
        ))}
        {points.map((p) => (
          <div
            key={p.date}
            className="viz-col"
            {...bind(`${p.date}: ${p.value} ${valueLabel}`)}
          >
            <span className="viz-col-fill" style={{ height: at(p.value) }}>
              {p.value === max && max > 0 && <span className="viz-col-cap">{p.value}</span>}
            </span>
          </div>
        ))}
      </div>

      <div className="viz-col-xaxis">
        {points.map((p) => (
          <span key={p.date} className={p.isToday ? 'viz-tick-today' : ''}>
            {p.day}
          </span>
        ))}
      </div>

      <Tip tip={tip} />
    </div>
  )
}

/**
 * Part-to-whole across a small number of categories, as one stacked bar with a
 * legend. Segments are separated by a 2px surface gap, never a border.
 */
export function SplitBar({ items }) {
  const { tip, bind } = useTip()
  const total = items.reduce((s, i) => s + i.value, 0) || 1

  return (
    <div className="viz-split">
      <div className="viz-split-bar">
        {items.map((item) => (
          <span
            key={item.label}
            className="viz-split-seg"
            style={{ flexGrow: item.value, background: item.color }}
            {...bind(`${item.label}: ${item.value} (${Math.round((item.value / total) * 100)}%)`)}
          />
        ))}
      </div>
      <ul className="viz-legend">
        {items.map((item) => (
          <li key={item.label}>
            <span className="viz-swatch" style={{ background: item.color }} aria-hidden="true" />
            {item.label}
            <strong>
              {item.value} · {Math.round((item.value / total) * 100)}%
            </strong>
          </li>
        ))}
      </ul>
      <Tip tip={tip} />
    </div>
  )
}
