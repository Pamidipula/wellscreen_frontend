import { useState } from 'react'
import {
  AuthError,
  fetchDepartmentAppointmentChart,
  runQueryReport,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const REPORTS = [
  {
    name: 'Diagnosis Trends',
    filters: ['from_date', 'to_date', 'range'],
  },
  {
    name: 'Patient Appointment Analytics',
    filters: ['tree_type', 'from_date', 'to_date'],
  },
  {
    name: 'Lab Test Report',
    filters: ['patient'],
  },
  {
    name: 'Inpatient Medication Orders',
    filters: ['company', 'from_date', 'to_date'],
  },
]

const yearStart = () => `${new Date().getFullYear()}-01-01`
const today = () => new Date().toISOString().slice(0, 10)

function cellValue(row, column, index) {
  if (Array.isArray(row)) return row[index] ?? '—'
  const value = row?.[column.fieldname]
  return value == null || value === '' ? '—' : String(value)
}

export default function ReportsPage({ onAuthError }) {
  const { t } = useLang()
  const [active, setActive] = useState(REPORTS[0].name)
  const [filters, setFilters] = useState({
    from_date: yearStart(),
    to_date: today(),
    range: 'Monthly',
    tree_type: 'Healthcare Practitioner',
    patient: '',
    company: 'BPS',
  })
  const [report, setReport] = useState(null)
  const [chart, setChart] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const spec = REPORTS.find((row) => row.name === active)

  function setFilter(key) {
    return (e) => setFilters((current) => ({ ...current, [key]: e.target.value }))
  }

  async function runReport() {
    setBusy(true)
    setError('')
    setReport(null)
    const payload = {}
    for (const key of spec.filters) {
      if (filters[key]) payload[key] = filters[key]
    }
    try {
      setReport(await runQueryReport(active, payload))
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function runChart() {
    setBusy(true)
    setError('')
    setChart(null)
    try {
      setChart(await fetchDepartmentAppointmentChart())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const columns = report?.columns || []
  const rows = report?.result || []
  const chartRows = (chart?.labels || []).map((label, index) => ({
    label,
    value: chart?.datasets?.[0]?.values?.[index] ?? '—',
  }))

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Reports')}</h2>
      </div>

      <div className="master-pills">
        {REPORTS.map((row) => (
          <button
            key={row.name}
            type="button"
            className={active === row.name ? 'active' : ''}
            onClick={() => { setActive(row.name); setReport(null); setError('') }}
          >
            {t(row.name)}
          </button>
        ))}
        <button type="button" className={active === 'chart' ? 'active' : ''} onClick={() => { setActive('chart'); setReport(null); setError('') }}>
          {t('Department appointments')}
        </button>
      </div>

      {active !== 'chart' && (
        <div className="form-grid" style={{ marginBottom: 16 }}>
          {spec.filters.includes('tree_type') && (
            <label className="field">
              <span>{t('Group by')}</span>
              <select value={filters.tree_type} onChange={setFilter('tree_type')}>
                <option value="Healthcare Practitioner">{t('Healthcare Practitioner')}</option>
                <option value="Medical Department">{t('Medical Department')}</option>
              </select>
            </label>
          )}
          {spec.filters.includes('from_date') && (
            <label className="field">
              <span>{t('From date')}</span>
              <input type="date" value={filters.from_date} onChange={setFilter('from_date')} />
            </label>
          )}
          {spec.filters.includes('to_date') && (
            <label className="field">
              <span>{t('To date')}</span>
              <input type="date" value={filters.to_date} onChange={setFilter('to_date')} />
            </label>
          )}
          {spec.filters.includes('range') && (
            <label className="field">
              <span>{t('Range')}</span>
              <select value={filters.range} onChange={setFilter('range')}>
                <option value="Monthly">{t('Monthly')}</option>
                <option value="Daily">{t('Daily')}</option>
                <option value="Weekly">{t('Weekly')}</option>
                <option value="Quarterly">{t('Quarterly')}</option>
                <option value="Yearly">{t('Yearly')}</option>
              </select>
            </label>
          )}
          {spec.filters.includes('patient') && (
            <label className="field">
              <span>{t('Member')}</span>
              <input value={filters.patient} onChange={setFilter('patient')} placeholder={t('Patient id')} />
            </label>
          )}
          {spec.filters.includes('company') && (
            <label className="field">
              <span>{t('Company')}</span>
              <input value={filters.company} onChange={setFilter('company')} />
            </label>
          )}
          <div className="modal-actions" style={{ alignSelf: 'end' }}>
            <button type="button" className="btn-primary" disabled={busy} onClick={runReport}>
              {busy ? t('Loading…') : t('Run report')}
            </button>
          </div>
        </div>
      )}

      {active === 'chart' && (
        <div className="modal-actions" style={{ marginBottom: 16 }}>
          <button type="button" className="btn-primary" disabled={busy} onClick={runChart}>
            {busy ? t('Loading…') : t('Run report')}
          </button>
        </div>
      )}

      {error && <p className="login-error">{error}</p>}

      {report && rows.length === 0 && (
        <p className="empty">{t('No report rows')}</p>
      )}
      {report && rows.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.fieldname || column.label}>{column.label || column.fieldname}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {columns.map((column, columnIndex) => (
                    <td key={column.fieldname || columnIndex}>{cellValue(row, column, columnIndex)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {chart && chartRows.length === 0 && !error && (
        <p className="empty">{t('No report rows')}</p>
      )}
      {chartRows.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Department')}</th>
                <th>{t('Appointments')}</th>
              </tr>
            </thead>
            <tbody>
              {chartRows.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td>{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
