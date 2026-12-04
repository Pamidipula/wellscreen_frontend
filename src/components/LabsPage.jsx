import { useEffect, useState } from 'react'
import {
  AuthError,
  fetchLabTestsList,
  getLabTest,
  updateLabTest,
  fetchSampleCollections,
  getSampleCollection,
} from '../api/frappe'
import LabTestForm from './LabTestForm'
import SampleCollectionForm from './SampleCollectionForm'
import { ChevronDown } from './Icons'
import { useLang } from '../i18n/LanguageContext'

const LAB_STATUSES = ['All Status', 'Draft', 'Completed', 'Approved', 'Rejected', 'Cancelled']
const SAMPLE_STATUSES = ['All Status', 'Pending', 'Partly Collected', 'Collected']

const statusClass = (s) => `status status-${String(s || '').toLowerCase().replace(/\s+/g, '-')}`

function LabTestDetail({ name, onClose, onSaved }) {
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState([])
  const { t } = useLang()

  useEffect(() => {
    getLabTest(name)
      .then((doc) => {
        setRecord(doc)
        setResults((doc.normal_test_items || []).map((row) => ({ ...row })))
      })
      .catch((err) => setError(err.message))
  }, [name])

  async function saveResults() {
    setBusy(true)
    setError('')
    try {
      const payload = {
        result_date: new Date().toISOString().slice(0, 10),
        normal_test_items: results.map((row) => ({
          name: row.name,
          lab_test_name: row.lab_test_name,
          result_value: row.result_value,
          lab_test_uom: row.lab_test_uom,
        })),
      }
      const updated = await updateLabTest(name, payload)
      setRecord(updated)
      setResults((updated.normal_test_items || results).map((row) => ({ ...row })))
      onSaved()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Lab Test')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Member')}:</strong> {record.patient_name} ({record.patient})</span>
              <span><strong>{t('Test')}:</strong> {record.lab_test_name || record.template}</span>
              <span>
                <strong>{t('Status')}:</strong>{' '}
                <span className={statusClass(record.status)}>{t(record.status)}</span>
              </span>
              <span><strong>{t('Date')}:</strong> {record.date || '—'}{record.time ? ` ${String(record.time).slice(0, 5)}` : ''}</span>
              <span><strong>{t('Result date')}:</strong> {record.result_date || '—'}</span>
              {record.practitioner_name && (
                <span><strong>{t('Wellness Practitioner')}:</strong> {record.practitioner_name}</span>
              )}
              {record.sample && (
                <span><strong>{t('Sample ID')}:</strong> {record.sample}</span>
              )}
            </div>

            {results.length > 0 && (
              <div className="table-wrap" style={{ marginTop: 16 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Parameter')}</th>
                      <th>{t('Result')}</th>
                      <th>{t('Unit')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((row, i) => (
                      <tr key={row.name || i}>
                        <td>{row.lab_test_name}</td>
                        <td>
                          <input
                            className="inline-input"
                            value={row.result_value ?? ''}
                            onChange={(e) => {
                              const next = results.slice()
                              next[i] = { ...next[i], result_value: e.target.value }
                              setResults(next)
                            }}
                          />
                        </td>
                        <td>{row.lab_test_uom || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Close')}
          </button>
          {results.length > 0 && (
            <button type="button" className="btn-primary" onClick={saveResults} disabled={busy}>
              {busy ? t('Saving…') : t('Save Results')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function SampleDetail({ name, onClose }) {
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const { t } = useLang()

  useEffect(() => {
    getSampleCollection(name)
      .then(setRecord)
      .catch((err) => setError(err.message))
  }, [name])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Sample Collection')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <div className="detail-facts detail-facts-column">
            <span><strong>{t('Record')}:</strong> {record.name}</span>
            <span><strong>{t('Member')}:</strong> {record.patient_name} ({record.patient})</span>
            <span><strong>{t('Sample')}:</strong> {record.sample || '—'}</span>
            <span>
              <strong>{t('Status')}:</strong>{' '}
              <span className={statusClass(record.status)}>{t(record.status)}</span>
            </span>
            <span><strong>{t('Collected on')}:</strong> {record.collected_time || '—'}</span>
            {record.collected_by && (
              <span><strong>{t('Collected by')}:</strong> {record.collected_by}</span>
            )}
            {record.sample_details && (
              <span><strong>{t('Collection details')}:</strong> {record.sample_details}</span>
            )}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Close')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function LabsPage({ search, onAuthError }) {
  const [tab, setTab] = useState('tests')
  const [labs, setLabs] = useState(null)
  const [samples, setSamples] = useState(null)
  const [status, setStatus] = useState('All Status')
  const [selectedLab, setSelectedLab] = useState(null)
  const [selectedSample, setSelectedSample] = useState(null)
  const [showLabForm, setShowLabForm] = useState(false)
  const [showSampleForm, setShowSampleForm] = useState(false)
  const { t } = useLang()

  async function loadLabs() {
    try {
      setLabs(await fetchLabTestsList())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  async function loadSamples() {
    try {
      setSamples(await fetchSampleCollections())
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    loadLabs()
    loadSamples()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setStatus('All Status')
  }, [tab])

  const q = search.toLowerCase()
  const labRows = (labs ?? [])
    .filter((l) => status === 'All Status' || l.status === status)
    .filter(
      (l) =>
        (l.patient_name || '').toLowerCase().includes(q) ||
        (l.template || '').toLowerCase().includes(q) ||
        (l.lab_test_name || '').toLowerCase().includes(q) ||
        (l.name || '').toLowerCase().includes(q),
    )
  const sampleRows = (samples ?? [])
    .filter((s) => status === 'All Status' || s.status === status)
    .filter(
      (s) =>
        (s.patient_name || '').toLowerCase().includes(q) ||
        (s.sample || '').toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q),
    )

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Lab Tests')}</h2>
        <div className="chip-select">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {(tab === 'tests' ? LAB_STATUSES : SAMPLE_STATUSES).map((s) => (
              <option key={s} value={s}>{t(s)}</option>
            ))}
          </select>
          <ChevronDown />
        </div>
        {tab === 'tests' ? (
          <button type="button" className="btn-primary" onClick={() => setShowLabForm(true)}>
            {t('+ New Lab Test')}
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={() => setShowSampleForm(true)}>
            {t('+ New Sample')}
          </button>
        )}
      </div>

      <div className="master-pills">
        <button type="button" className={tab === 'tests' ? 'active' : ''} onClick={() => setTab('tests')}>
          {t('Lab Tests')}
        </button>
        <button type="button" className={tab === 'samples' ? 'active' : ''} onClick={() => setTab('samples')}>
          {t('Sample Collection')}
        </button>
      </div>

      {tab === 'tests' ? (
        labs === null ? (
          <p className="empty">{t('Loading lab tests…')}</p>
        ) : labRows.length === 0 ? (
          <p className="empty">{t('No lab tests found')}</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('Record')}</th>
                  <th>{t('Date')}</th>
                  <th>{t('Member')}</th>
                  <th>{t('Test')}</th>
                  <th>{t('Wellness Practitioner')}</th>
                  <th>{t('Status')}</th>
                </tr>
              </thead>
              <tbody>
                {labRows.map((l) => (
                  <tr key={l.name} className="row-click" onClick={() => setSelectedLab(l.name)}>
                    <td>{l.name}</td>
                    <td>{l.date || l.result_date || '—'}</td>
                    <td><strong>{l.patient_name}</strong></td>
                    <td>{l.lab_test_name || l.template}</td>
                    <td>{l.practitioner_name || '—'}</td>
                    <td><span className={statusClass(l.status)}>{t(l.status)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : samples === null ? (
        <p className="empty">{t('Loading sample collections…')}</p>
      ) : sampleRows.length === 0 ? (
        <p className="empty">{t('No sample collections found')}</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('Record')}</th>
                <th>{t('Member')}</th>
                <th>{t('Sample')}</th>
                <th>{t('Collected on')}</th>
                <th>{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {sampleRows.map((s) => (
                <tr key={s.name} className="row-click" onClick={() => setSelectedSample(s.name)}>
                  <td>{s.name}</td>
                  <td><strong>{s.patient_name}</strong></td>
                  <td>{s.sample || '—'}</td>
                  <td>{s.collected_time ? String(s.collected_time).slice(0, 16).replace('T', ' ') : '—'}</td>
                  <td><span className={statusClass(s.status)}>{t(s.status)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedLab && (
        <LabTestDetail
          name={selectedLab}
          onClose={() => setSelectedLab(null)}
          onSaved={() => loadLabs()}
        />
      )}
      {selectedSample && (
        <SampleDetail name={selectedSample} onClose={() => setSelectedSample(null)} />
      )}
      {showLabForm && (
        <LabTestForm
          onClose={() => setShowLabForm(false)}
          onSaved={() => {
            setShowLabForm(false)
            loadLabs()
          }}
        />
      )}
      {showSampleForm && (
        <SampleCollectionForm
          onClose={() => setShowSampleForm(false)}
          onSaved={() => {
            setShowSampleForm(false)
            loadSamples()
          }}
        />
      )}
    </section>
  )
}
