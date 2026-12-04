import { useEffect, useState } from 'react'
import {
  AuthError,
  cancelRequest,
  fetchMedicationRequests,
  fetchServiceRequests,
  getMedicationRequest,
  getServiceRequest,
  makeFromServiceRequest,
  setMedicationRequestStatus,
  setServiceRequestStatus,
} from '../api/frappe'
import MedicationRequestForm from './MedicationRequestForm'
import ServiceRequestForm from './ServiceRequestForm'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

const SERVICE_STATUSES = [
  'draft-Request Status',
  'active-Request Status',
  'on-hold-Request Status',
  'completed-Request Status',
  'revoked-Request Status',
  'entered-in-error-Request Status',
  'unknown-Request Status',
]

const MEDICATION_STATUSES = [
  'draft-Medication Request Status',
  'active-Medication Request Status',
  'on-hold-Medication Request Status',
  'ended-Medication Request Status',
  'stopped-Medication Request Status',
  'completed-Medication Request Status',
  'cancelled-Medication Request Status',
  'entered-in-error-Medication Request Status',
  'unknown-Medication Request Status',
]

const MAKE_LABEL = {
  'Lab Test Template': 'Make Lab Test',
  'Clinical Procedure Template': 'Make Clinical Procedure',
  'Therapy Type': 'Make Therapy Session',
  'Observation Template': 'Make Observation',
  'Appointment Type': 'Make Appointment',
}

function statusText(value) {
  return String(value || '')
    .replace(/-Medication Request Status$/, '')
    .replace(/-Request Status$/, '')
}

function statusClass(value) {
  return `status status-${statusText(value).toLowerCase().replace(/\s+/g, '-')}`
}

function createdName(result) {
  if (!result) return ''
  if (typeof result === 'string') return result
  return result.name || ''
}

function RequestDetail({ kind, name, onClose, onChanged }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const service = kind === 'service'
  const statuses = service ? SERVICE_STATUSES : MEDICATION_STATUSES

  function load() {
    const getter = service ? getServiceRequest : getMedicationRequest
    getter(name)
      .then((row) => {
        setRecord(row)
        setStatus(row?.status || '')
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [name, kind])

  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await action()
      const made = createdName(result)
      if (made) setNotice(`${t('Created')} ${made}`)
      load()
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const makeLabel = record && MAKE_LABEL[record.template_dt]

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t(service ? 'Service Request' : 'Medication Request')}</h2>
        {error && <p className="login-error">{error}</p>}
        {notice && <p className="detail-note">{notice}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Member')}:</strong> {record.patient_name || record.patient}</span>
              <span>
                <strong>{t('Status')}:</strong>{' '}
                <span className={statusClass(record.status)}>{t(statusText(record.status)) || '—'}</span>
              </span>
              <span><strong>{t('Order date')}:</strong> {record.order_date || '—'}{record.order_time ? ` ${String(record.order_time).slice(0, 5)}` : ''}</span>
              {service ? (
                <span><strong>{t('Order template')}:</strong> {record.template_dn || '—'} ({record.template_dt || '—'})</span>
              ) : (
                <>
                  <span><strong>{t('Medication item')}:</strong> {record.medication_item || record.medication || '—'}</span>
                  <span><strong>{t('Dosage')}:</strong> {record.dosage || '—'}{record.dosage_form ? ` · ${record.dosage_form}` : ''}</span>
                </>
              )}
              {record.quantity != null && <span><strong>{t('Quantity')}:</strong> {record.quantity}</span>}
              {record.practitioner && <span><strong>{t('Wellness Practitioner')}:</strong> {record.practitioner}</span>}
              {record.company && <span><strong>{t('Company')}:</strong> {record.company}</span>}
            </div>
            {record.docstatus !== 2 && (
              <div className="form-grid" style={{ marginTop: 12 }}>
                <label className="field form-span">
                  <span>{t('Set status')}</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    {statuses.map((value) => (
                      <option key={value} value={value}>{t(statusText(value))}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
          {record && record.docstatus !== 2 && (
            <button
              type="button"
              className="btn-primary"
              disabled={busy || !status || status === record.status}
              onClick={() => run(() => (
                service
                  ? setServiceRequestStatus(record.name, status)
                  : setMedicationRequestStatus(record.name, status)
              ))}
            >
              {busy ? t('Saving…') : t('Update status')}
            </button>
          )}
          {record && service && makeLabel && record.docstatus !== 2 && (
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() => run(() => makeFromServiceRequest(record.template_dt, record.name))}
            >
              {t(makeLabel)}
            </button>
          )}
          {record && record.docstatus === 1 && (
            <button
              type="button"
              className="btn-danger"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(t('Cancel this request?'))) return
                run(() => cancelRequest(service ? 'Service Request' : 'Medication Request', record.name))
              }}
            >
              {t('Cancel request')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function RequestsPage({ search, onAuthError }) {
  const { t } = useLang()
  const [tab, setTab] = useState('service')
  const [rows, setRows] = useState(null)
  const [status, setStatus] = useState('All Status')
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const service = tab === 'service'
  const statuses = service ? SERVICE_STATUSES : MEDICATION_STATUSES

  async function load() {
    try {
      setRows(await (service ? fetchServiceRequests() : fetchMedicationRequests()))
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    setRows(null)
    setStatus('All Status')
    setSelected(null)
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const q = search.toLowerCase()
  const visible = (rows ?? []).filter((row) => {
    if (status !== 'All Status' && row.status !== status) return false
    const hay = [row.patient_name, row.patient, row.template_dn, row.medication_item, row.name]
      .join(' ')
      .toLowerCase()
    return !q || hay.includes(q)
  })

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Service & Medication Requests')}</h2>
        <div className="chip-select">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All Status">{t('All Status')}</option>
            {statuses.map((value) => (
              <option key={value} value={value}>{t(statusText(value))}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowForm(true)}>
          {t(service ? '+ New Service Request' : '+ New Medication Request')}
        </button>
      </div>

      <div className="master-pills">
        <button type="button" className={service ? 'active' : ''} onClick={() => setTab('service')}>
          {t('Service Requests')}
        </button>
        <button type="button" className={!service ? 'active' : ''} onClick={() => setTab('medication')}>
          {t('Medication Requests')}
        </button>
      </div>

      {rows === null ? (
        <p className="empty">{t('Loading requests…')}</p>
      ) : visible.length === 0 ? (
        <p className="empty">{t('No requests found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Date')}</th>
                <th>{t('Member')}</th>
                <th>{service ? t('Order template') : t('Medication item')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.name} className="row-click" onClick={() => setSelected(row.name)}>
                  <td>{row.name}</td>
                  <td>{row.order_date || '—'}</td>
                  <td>{row.patient_name || row.patient}</td>
                  <td>{service ? (row.template_dn || '—') : (row.medication_item || row.medication || '—')}</td>
                  <td><span className={statusClass(row.status)}>{t(statusText(row.status)) || '—'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <RequestDetail
          kind={tab}
          name={selected}
          onClose={() => setSelected(null)}
          onChanged={load}
        />
      )}
      {showForm && service && (
        <ServiceRequestForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load() }} />
      )}
      {showForm && !service && (
        <MedicationRequestForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load() }} />
      )}
    </section>
  )
}
