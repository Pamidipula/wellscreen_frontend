import { useEffect, useState } from 'react'
import {
  AuthError,
  addObservationNote,
  approveDiagnosticReport,
  createDiagnosticReport,
  createObservation,
  fetchBillingPatients,
  fetchDiagnosticReports,
  fetchObservationTemplates,
  fetchObservations,
  getDiagnosticReport,
  getObservation,
  getObservationDetails,
  recordObservationResult,
  setObservationStatus,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const OBS_STATUSES = [
  'Registered',
  'Preliminary',
  'Final',
  'Amended',
  'Corrected',
  'Cancelled',
  'Entered in Error',
]

const statusClass = (s) => `status status-${String(s || '').toLowerCase().replace(/\s+/g, '-')}`

function resultOf(record) {
  if (!record) return ''
  return record.result_data || record.result_float || record.result_text || record.result_select || ''
}

function ObservationDetail({ name, onClose, onChanged }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [result, setResult] = useState('')
  const [note, setNote] = useState('')
  const [status, setStatus] = useState('Preliminary')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function load() {
    getObservation(name)
      .then((row) => {
        setRecord(row)
        setResult(String(resultOf(row) || ''))
        setStatus(row?.status || 'Preliminary')
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [name])

  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
      load()
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Observation')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? <p className="empty">{t('Loading…')}</p> : record && (
          <>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Member')}:</strong> {record.patient_name || record.patient}</span>
              <span><strong>{t('Template')}:</strong> {record.observation_template}</span>
              <span><strong>{t('Category')}:</strong> {record.observation_category || '—'}</span>
              <span>
                <strong>{t('Status')}:</strong>{' '}
                <span className={statusClass(record.status)}>{record.status ? t(record.status) : '—'}</span>
              </span>
              <span><strong>{t('Result')}:</strong> {resultOf(record) || '—'}</span>
            </div>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <label className="field">
                <span>{t('Result')}</span>
                <input value={result} onChange={(e) => setResult(e.target.value)} />
              </label>
              <label className="field">
                <span>{t('Set status')}</span>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {OBS_STATUSES.map((value) => <option key={value} value={value}>{t(value)}</option>)}
                </select>
              </label>
              <label className="field form-span">
                <span>{t('Note')}</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
            </div>
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
          {record && (
            <>
              <button type="button" className="btn-primary" disabled={busy || !result} onClick={() => run(() => recordObservationResult(record.name, result, note))}>
                {t('Save result')}
              </button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => run(() => setObservationStatus(record.name, status))}>
                {t('Update status')}
              </button>
              <button type="button" className="btn-secondary" disabled={busy || !note} onClick={() => run(() => addObservationNote(record.name, note))}>
                {t('Add note')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function ReportDetail({ name, onClose, onChanged }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [details, setDetails] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getDiagnosticReport(name).then(setRecord).catch((err) => setError(err.message))
    getObservationDetails(name).then(setDetails).catch(() => setDetails([]))
  }, [name])

  async function approve() {
    setBusy(true)
    setError('')
    try {
      await approveDiagnosticReport(name)
      const row = await getDiagnosticReport(name)
      setRecord(row)
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Diagnostic Report')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? <p className="empty">{t('Loading…')}</p> : record && (
          <div className="detail-facts detail-facts-column">
            <span><strong>{t('Record')}:</strong> {record.name}</span>
            <span><strong>{t('Member')}:</strong> {record.patient_name || record.patient}</span>
            <span><strong>{t('Title')}:</strong> {record.title || '—'}</span>
            <span>
              <strong>{t('Status')}:</strong>{' '}
              <span className={statusClass(record.status)}>{record.status ? t(record.status) : '—'}</span>
            </span>
            {record.ref_doctype && <span><strong>{t('Source')}:</strong> {record.ref_doctype} {record.docname || ''}</span>}
            <span><strong>{t('Observations')}:</strong> {Array.isArray(details) ? details.length : '—'}</span>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
          {record && record.status !== 'Approved' && (
            <button type="button" className="btn-primary" disabled={busy} onClick={approve}>
              {t('Approve observations')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ObservationsPage({ search, onAuthError }) {
  const { t } = useLang()
  const [tab, setTab] = useState('observations')
  const [rows, setRows] = useState(null)
  const [patients, setPatients] = useState([])
  const [templates, setTemplates] = useState([])
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ patient: '', template: '', title: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const observations = tab === 'observations'

  async function load() {
    try {
      setRows(await (observations ? fetchObservations() : fetchDiagnosticReports()))
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    }
  }

  useEffect(() => {
    setRows(null)
    setSelected(null)
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  useEffect(() => {
    fetchBillingPatients().then(setPatients).catch(() => {})
    fetchObservationTemplates().then(setTemplates).catch(() => {})
  }, [])

  const q = search.toLowerCase()
  const visible = (rows ?? []).filter((row) => {
    const hay = [row.name, row.patient, row.patient_name, row.observation_template, row.title, row.status].join(' ').toLowerCase()
    return !q || hay.includes(q)
  })
  const patient = patients.find((row) => row.name === form.patient)

  async function create(e) {
    e.preventDefault()
    if (!form.patient || (observations && !form.template)) {
      setError(t('Member and template are required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      if (observations) {
        await createObservation({
          patient: form.patient,
          observation_template: form.template,
          observation_category: templates.find((row) => row.name === form.template)?.observation_category || 'Laboratory',
          company: patient?.company || 'BPS',
        })
      } else {
        await createDiagnosticReport({
          patient: form.patient,
          company: patient?.company || 'BPS',
          status: 'Open',
          title: form.title || undefined,
        })
      }
      setShowForm(false)
      await load()
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Observations & Diagnostic Report')}</h2>
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          {t(observations ? '+ New Observation' : '+ New Diagnostic Report')}
        </button>
      </div>
      <div className="master-pills">
        <button type="button" className={observations ? 'active' : ''} onClick={() => setTab('observations')}>{t('Observations')}</button>
        <button type="button" className={!observations ? 'active' : ''} onClick={() => setTab('reports')}>{t('Diagnostic Reports')}</button>
      </div>
      {error && <p className="login-error">{error}</p>}
      {rows === null ? (
        <p className="empty">{t('Loading…')}</p>
      ) : visible.length === 0 ? (
        <p className="empty">{t('No records found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Member')}</th>
                <th>{observations ? t('Template') : t('Title')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.name} className="row-click" onClick={() => setSelected(row.name)}>
                  <td>{row.name}</td>
                  <td>{row.patient_name || row.patient}</td>
                  <td>{observations ? row.observation_template : (row.title || '—')}</td>
                  <td><span className={statusClass(row.status)}>{row.status ? t(row.status) : '—'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {selected && observations && (
        <ObservationDetail name={selected} onClose={() => setSelected(null)} onChanged={load} />
      )}
      {selected && !observations && (
        <ReportDetail name={selected} onClose={() => setSelected(null)} onChanged={load} />
      )}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={create}>
            <h2 className="panel-title">{t(observations ? 'New Observation' : 'New Diagnostic Report')}</h2>
            <div className="form-grid">
              <label className="field form-span">
                <span>{t('Member *')}</span>
                <select value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} autoFocus>
                  <option value="">{t('— Select member —')}</option>
                  {patients.map((row) => (
                    <option key={row.name} value={row.name}>{row.patient_name} ({row.name})</option>
                  ))}
                </select>
              </label>
              {observations ? (
                <label className="field form-span">
                  <span>{t('Template *')}</span>
                  <select value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })}>
                    <option value="">{t('— Select template —')}</option>
                    {templates.map((row) => (
                      <option key={row.name} value={row.name}>{row.observation || row.name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="field form-span">
                  <span>{t('Title')}</span>
                  <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </label>
              )}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>{t('Cancel')}</button>
              <button type="submit" className="btn-primary" disabled={busy}>{busy ? t('Saving…') : t('Save')}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
