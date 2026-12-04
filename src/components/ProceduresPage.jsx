import { useEffect, useState } from 'react'
import {
  fetchProcedures,
  getProcedure,
  getProcedureConsumables,
  procedureAction,
  AuthError,
} from '../api/frappe'
import ProcedureForm from './ProcedureForm'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

const STATUSES = ['All Status', 'Draft', 'Pending', 'In Progress', 'Completed', 'Cancelled']

const statusClass = (s) => `status status-${String(s || '').toLowerCase().replace(/\s+/g, '-')}`

function ProcedureDetail({ name, onClose, onChanged }) {
  const [record, setRecord] = useState(null)
  const [consumables, setConsumables] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useLang()

  function load() {
    getProcedure(name)
      .then((row) => {
        setRecord(row)
        if (row?.procedure_template) {
          getProcedureConsumables(row.procedure_template)
            .then(setConsumables)
            .catch(() => setConsumables([]))
        }
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [name])

  async function act(method) {
    setBusy(true)
    setError('')
    try {
      await procedureAction(name, method)
      load()
      onChanged?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Clinical Procedure')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <div className="detail-facts detail-facts-column">
            <span><strong>{t('Record')}:</strong> {record.name}</span>
            <span><strong>{t('Member')}:</strong> {record.patient_name} ({record.patient})</span>
            <span><strong>{t('Procedure')}:</strong> {record.procedure_template}</span>
            <span>
              <strong>{t('Status')}:</strong>{' '}
              <span className={statusClass(record.status)}>{t(record.status)}</span>
            </span>
            <span><strong>{t('Start')}:</strong> {record.start_date || '—'}{record.start_time ? ` ${String(record.start_time).slice(0, 5)}` : ''}</span>
            {(record.practitioner_name || record.practitioner) && (
              <span><strong>{t('Wellness Practitioner')}:</strong> {record.practitioner_name || record.practitioner}</span>
            )}
            {record.medical_department && (
              <span><strong>{t('Department')}:</strong> {record.medical_department}</span>
            )}
            {record.service_unit && (
              <span><strong>{t('Service unit')}:</strong> {record.service_unit}</span>
            )}
            {record.notes && <span><strong>{t('Notes')}:</strong> {record.notes}</span>}
            {consumables.length > 0 && (
              <span><strong>{t('Consumables')}:</strong> {consumables.map((row) => row.item_code || row.item || row.name).join(', ')}</span>
            )}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Close')}
          </button>
          {record && (record.status === 'Draft' || record.status === 'Pending') && (
            <button type="button" className="btn-primary" disabled={busy} onClick={() => act('start_procedure')}>
              {t('Start procedure')}
            </button>
          )}
          {record && record.status === 'In Progress' && (
            <button type="button" className="btn-primary" disabled={busy} onClick={() => act('complete_procedure')}>
              {t('Complete procedure')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ProceduresPage({ search, onAuthError }) {
  const [procedures, setProcedures] = useState(null)
  const [status, setStatus] = useState('All Status')
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const { t } = useLang()

  async function load() {
    try {
      setProcedures(await fetchProcedures())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rows = (procedures ?? [])
    .filter((p) => status === 'All Status' || p.status === status)
    .filter(
      (p) =>
        (p.patient_name || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.procedure_template || '').toLowerCase().includes(search.toLowerCase()),
    )

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Clinical Procedures')}</h2>
        <div className="chip-select">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(s)}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          {t('+ New Procedure')}
        </button>
      </div>

      {procedures === null ? (
        <p className="empty">{t('Loading procedures…')}</p>
      ) : rows.length === 0 ? (
        <p className="empty">{t('No procedures found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Date')}</th>
                <th>{t('Member')}</th>
                <th>{t('Procedure')}</th>
                <th>{t('Wellness Practitioner')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.name} className="row-click" onClick={() => setSelected(p.name)}>
                  <td>{p.name}</td>
                  <td>{p.start_date || '—'}</td>
                  <td><strong>{p.patient_name}</strong></td>
                  <td>{p.procedure_template}</td>
                  <td>{p.practitioner_name || '—'}</td>
                  <td><span className={statusClass(p.status)}>{t(p.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <ProcedureDetail name={selected} onClose={() => setSelected(null)} onChanged={load} />
      )}

      {showForm && (
        <ProcedureForm
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false)
            load()
          }}
        />
      )}
    </section>
  )
}
