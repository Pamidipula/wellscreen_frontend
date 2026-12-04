import { useEffect, useState } from 'react'
import { MASTERS, fetchMaster, AuthError } from '../api/frappe'
import MedicationsPage from './MedicationsPage'
import { useLang } from '../i18n/LanguageContext'

function cell(row, col, t) {
  const value = row[col.key]
  if (col.bool) return value ? t('Yes') : '—'
  if (col.pill) {
    if (!value) return '—'
    return (
      <span className={`status status-${String(value).toLowerCase().replace(/\s+/g, '-')}`}>
        {t(value)}
      </span>
    )
  }
  const text = value === null || value === undefined || value === '' ? '—' : value
  return col.strong ? <strong>{text}</strong> : text
}

export default function MastersPage({ search, onAuthError }) {
  const { t } = useLang()
  const [active, setActive] = useState('practitioners')
  const [cache, setCache] = useState({})
  const [medClassFilter, setMedClassFilter] = useState('')

  const config = MASTERS[active]
  const rows = cache[active]
  const catalog = config?.catalog

  useEffect(() => {
    if (catalog || cache[active]) return
    let cancelled = false
    fetchMaster(active)
      .then((data) => {
        if (!cancelled) setCache((c) => ({ ...c, [active]: data }))
      })
      .catch((err) => {
        if (err instanceof AuthError) onAuthError()
        else console.error(err)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const q = search.toLowerCase()
  const visible = (rows ?? []).filter(
    (row) =>
      !q ||
      (config.columns || []).some((col) =>
        String(row[col.key] ?? '').toLowerCase().includes(q),
      ),
  )

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Masters')}</h2>
      </div>

      <div className="master-pills">
        {Object.entries(MASTERS).map(([key, m]) => (
          <button
            key={key}
            type="button"
            className={active === key ? 'active' : ''}
            onClick={() => setActive(key)}
          >
            {t(m.label)}
          </button>
        ))}
      </div>

      {catalog ? (
        <MedicationsPage
          embedded
          focus={catalog}
          search={search}
          initialClass={active === 'medications' ? medClassFilter : ''}
          onAuthError={onAuthError}
          onPickClass={
            catalog === 'classes'
              ? (name) => {
                  setMedClassFilter(name)
                  setActive('medications')
                }
              : undefined
          }
        />
      ) : rows === undefined ? (
        <p className="empty">{t('Loading records…')}</p>
      ) : visible.length === 0 ? (
        <p className="empty">{t('No records found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {config.columns.map((col) => (
                  <th key={col.key}>{t(col.label)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.name}>
                  {config.columns.map((col) => (
                    <td key={col.key}>{cell(row, col, t)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
