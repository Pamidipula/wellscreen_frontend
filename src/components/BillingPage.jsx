import { useEffect, useState } from 'react'
import {
  AuthError,
  createSalesInvoiceFromServices,
  fetchBillingPatients,
  fetchSalesInvoices,
  getDrugsToInvoice,
  getSalesInvoice,
  getServicesToInvoice,
  submitSalesInvoice,
} from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const statusClass = (s) => `status status-${String(s || '').toLowerCase().replace(/\s+/g, '-')}`

function money(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function InvoiceDetail({ name, onClose, onChanged }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function load() {
    getSalesInvoice(name)
      .then(setRecord)
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [name])

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const doc = record?.doctype ? record : await getSalesInvoice(name)
      await submitSalesInvoice(doc)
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
        <h2 className="panel-title">{t('Sales Invoice')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Member')}:</strong> {record.patient || '—'}</span>
              <span><strong>{t('Customer')}:</strong> {record.customer || '—'}</span>
              <span><strong>{t('Company')}:</strong> {record.company || '—'}</span>
              <span><strong>{t('Date')}:</strong> {record.posting_date || '—'}</span>
              <span>
                <strong>{t('Status')}:</strong>{' '}
                <span className={statusClass(record.status)}>{record.status ? t(record.status) : '—'}</span>
              </span>
              <span><strong>{t('Grand total')}:</strong> {money(record.grand_total)}</span>
              <span><strong>{t('Outstanding')}:</strong> {money(record.outstanding_amount)}</span>
            </div>
            {Array.isArray(record.items) && record.items.length > 0 && (
              <div className="table-wrap" style={{ marginTop: 12 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Item')}</th>
                      <th>{t('Qty')}</th>
                      <th>{t('Rate')}</th>
                      <th>{t('Amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.items.map((item, index) => (
                      <tr key={item.name || index}>
                        <td>{item.item_name || item.item_code || item.description}</td>
                        <td>{item.qty}</td>
                        <td>{money(item.rate)}</td>
                        <td>{money(item.amount ?? Number(item.rate) * Number(item.qty))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
          {record && record.status === 'Draft' && record.docstatus !== 1 && (
            <button type="button" className="btn-primary" disabled={busy} onClick={submit}>
              {busy ? t('Saving…') : t('Submit invoice')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function BillingPage({ search, onAuthError }) {
  const { t } = useLang()
  const [invoices, setInvoices] = useState(null)
  const [patients, setPatients] = useState([])
  const [patientId, setPatientId] = useState('')
  const [encounter, setEncounter] = useState('')
  const [services, setServices] = useState(null)
  const [picked, setPicked] = useState({})
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadInvoices() {
    try {
      setInvoices(await fetchSalesInvoices())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    }
  }

  useEffect(() => {
    loadInvoices()
    fetchBillingPatients().then(setPatients).catch((err) => {
      if (err instanceof AuthError) onAuthError()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const patient = patients.find((row) => row.name === patientId)
  const q = search.toLowerCase()
  const visible = (invoices ?? []).filter((row) => {
    const hay = [row.name, row.patient, row.customer, row.status, row.company].join(' ').toLowerCase()
    return !q || hay.includes(q)
  })

  async function loadUnbilled() {
    if (!patient) {
      setError(t('Select a member'))
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    setPicked({})
    try {
      const [serviceRows, drugRows] = await Promise.all([
        getServicesToInvoice({
          patient: patient.name,
          customer: patient.customer,
          company: patient.company || 'BPS',
        }),
        encounter
          ? getDrugsToInvoice({ encounter, customer: patient.customer })
          : Promise.resolve([]),
      ])
      setServices([...(serviceRows || []), ...(drugRows || [])])
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else {
        setServices([])
        setError(err.message)
      }
    } finally {
      setBusy(false)
    }
  }

  function toggle(key) {
    setPicked((current) => ({ ...current, [key]: !current[key] }))
  }

  async function createInvoice() {
    const rows = (services || []).filter((_, index) => picked[index])
    if (!patient || rows.length === 0) {
      setError(t('Select at least one unbilled row'))
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const created = await createSalesInvoiceFromServices({
        patient: patient.name,
        customer: patient.customer,
        company: patient.company || rows.find((row) => row.company)?.company || 'BPS',
        rows,
      })
      setNotice(`${t('Created')} ${created?.name || ''}`.trim())
      setPicked({})
      await loadInvoices()
      if (created?.name) setSelected(created.name)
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
        <h2 className="panel-title patients-title">{t('Billing')}</h2>
      </div>

      {error && <p className="login-error">{error}</p>}
      {notice && <p className="detail-note">{notice}</p>}

      <div className="form-grid" style={{ marginBottom: 16 }}>
        <label className="field">
          <span>{t('Member')}</span>
          <select value={patientId} onChange={(e) => { setPatientId(e.target.value); setServices(null) }}>
            <option value="">{t('— Select member —')}</option>
            {patients.map((row) => (
              <option key={row.name} value={row.name}>{row.patient_name} ({row.name})</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('Encounter for drugs')}</span>
          <input
            value={encounter}
            onChange={(e) => setEncounter(e.target.value)}
            placeholder="HLC-ENC-…"
          />
        </label>
        <div className="modal-actions" style={{ alignSelf: 'end' }}>
          <button type="button" className="btn-secondary" disabled={busy} onClick={loadUnbilled}>
            {busy ? t('Loading…') : t('Find unbilled')}
          </button>
          <button type="button" className="btn-primary" disabled={busy} onClick={createInvoice}>
            {t('Create invoice')}
          </button>
        </div>
      </div>

      {services && (
        services.length === 0 ? (
          <p className="empty">{t('No unbilled services')}</p>
        ) : (
          <div className="table-wrap" style={{ marginBottom: 18 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th />
                  <th>{t('Source')}</th>
                  <th>{t('Service')}</th>
                  <th>{t('Rate')}</th>
                </tr>
              </thead>
              <tbody>
                {services.map((row, index) => (
                  <tr key={`${row.reference_name || row.dn || index}`}>
                    <td>
                      <input type="checkbox" checked={!!picked[index]} onChange={() => toggle(index)} />
                    </td>
                    <td>{row.reference_type || row.dt || '—'} {row.reference_name || row.dn || ''}</td>
                    <td>{row.service || row.item || row.item_code || '—'}</td>
                    <td>{money(row.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <h3 className="detail-sub">{t('Sales invoices')}</h3>
      {invoices === null ? (
        <p className="empty">{t('Loading invoices…')}</p>
      ) : visible.length === 0 ? (
        <p className="empty">{t('No invoices found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Date')}</th>
                <th>{t('Member')}</th>
                <th>{t('Company')}</th>
                <th>{t('Grand total')}</th>
                <th>{t('Outstanding')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.name} className="row-click" onClick={() => setSelected(row.name)}>
                  <td>{row.name}</td>
                  <td>{row.posting_date || '—'}</td>
                  <td>{row.patient || row.customer}</td>
                  <td>{row.company || '—'}</td>
                  <td>{money(row.grand_total)}</td>
                  <td>{money(row.outstanding_amount)}</td>
                  <td><span className={statusClass(row.status)}>{row.status ? t(row.status) : '—'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <InvoiceDetail
          name={selected}
          onClose={() => setSelected(null)}
          onChanged={loadInvoices}
        />
      )}
    </section>
  )
}
