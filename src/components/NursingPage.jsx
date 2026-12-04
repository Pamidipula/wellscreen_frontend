import { useEffect, useState } from 'react'
import {
  AuthError,
  createNursingTask,
  createNursingTasksFromTemplate,
  fetchBillingPatients,
  fetchHealthcareActivities,
  fetchNursingTasks,
  fetchNursingTemplates,
  getNursingTask,
  setNursingTaskStatus,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const STATUSES = [
  'Requested',
  'Received',
  'Accepted',
  'Ready',
  'In Progress',
  'On Hold',
  'Completed',
  'Rejected',
  'Entered in Error',
]

const today = () => new Date().toISOString().slice(0, 10)
const statusClass = (s) => `status status-${String(s || '').toLowerCase().replace(/\s+/g, '-')}`

function TaskDetail({ name, onClose, onChanged }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [status, setStatus] = useState('Requested')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function load() {
    getNursingTask(name)
      .then((row) => {
        setRecord(row)
        setStatus(row?.status || 'Requested')
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [name])

  async function save() {
    setBusy(true)
    setError('')
    try {
      await setNursingTaskStatus(name, status)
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
        <h2 className="panel-title">{t('Nursing Task')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? <p className="empty">{t('Loading…')}</p> : record && (
          <>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Member')}:</strong> {record.patient_name || record.patient}</span>
              <span><strong>{t('Activity')}:</strong> {record.activity || '—'}</span>
              <span><strong>{t('Date')}:</strong> {record.date || '—'}</span>
              <span><strong>{t('Company')}:</strong> {record.company || '—'}</span>
              {record.description && <span><strong>{t('Description')}:</strong> {record.description}</span>}
            </div>
            <label className="field" style={{ marginTop: 12 }}>
              <span>{t('Set status')}</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((value) => <option key={value} value={value}>{t(value)}</option>)}
              </select>
            </label>
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
          {record && (
            <button type="button" className="btn-primary" disabled={busy || status === record.status} onClick={save}>
              {busy ? t('Saving…') : t('Update status')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function NursingPage({ search, onAuthError }) {
  const { t } = useLang()
  const [tasks, setTasks] = useState(null)
  const [patients, setPatients] = useState([])
  const [activities, setActivities] = useState([])
  const [templates, setTemplates] = useState([])
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ patient: '', activity: '', template: '', date: today() })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      setTasks(await fetchNursingTasks())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    }
  }

  useEffect(() => {
    load()
    fetchBillingPatients().then(setPatients).catch(() => {})
    fetchHealthcareActivities().then(setActivities).catch(() => {})
    fetchNursingTemplates().then(setTemplates).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const q = search.toLowerCase()
  const visible = (tasks ?? []).filter((row) => {
    const hay = [row.name, row.patient, row.patient_name, row.activity, row.status].join(' ').toLowerCase()
    return !q || hay.includes(q)
  })
  const patient = patients.find((row) => row.name === form.patient)

  async function create(e) {
    e.preventDefault()
    if (!form.patient || (!form.activity && !form.template)) {
      setError(t('Member and activity or checklist are required'))
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const company = patient?.company || 'BPS'
      if (form.template) {
        const created = await createNursingTasksFromTemplate({
          template: form.template,
          patient: form.patient,
          company,
          date: form.date,
        })
        setNotice(`${t('Created')} ${created.length}`)
      } else {
        const created = await createNursingTask({
          patient: form.patient,
          activity: form.activity,
          company,
          date: form.date,
        })
        setNotice(`${t('Created')} ${created?.name || ''}`.trim())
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
        <h2 className="panel-title patients-title">{t('Nursing')}</h2>
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          {t('+ New Nursing Task')}
        </button>
      </div>
      {error && <p className="login-error">{error}</p>}
      {notice && <p className="detail-note">{notice}</p>}
      {tasks === null ? (
        <p className="empty">{t('Loading…')}</p>
      ) : visible.length === 0 ? (
        <p className="empty">{t('No nursing tasks')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Date')}</th>
                <th>{t('Member')}</th>
                <th>{t('Activity')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.name} className="row-click" onClick={() => setSelected(row.name)}>
                  <td>{row.name}</td>
                  <td>{row.date || '—'}</td>
                  <td>{row.patient_name || row.patient}</td>
                  <td>{row.activity || '—'}</td>
                  <td><span className={statusClass(row.status)}>{row.status ? t(row.status) : '—'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {selected && <TaskDetail name={selected} onClose={() => setSelected(null)} onChanged={load} />}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={create}>
            <h2 className="panel-title">{t('New Nursing Task')}</h2>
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
              <label className="field">
                <span>{t('Activity')}</span>
                <select value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })}>
                  <option value="">{t('— Select activity —')}</option>
                  {activities.map((row) => <option key={row.name} value={row.name}>{row.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>{t('Checklist template')}</span>
                <select value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })}>
                  <option value="">{t('— None —')}</option>
                  {templates.map((row) => <option key={row.name} value={row.name}>{row.title || row.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>{t('Date *')}</span>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </label>
            </div>
            <p className="detail-note">{t('A checklist creates one task for each activity on the template.')}</p>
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
