import { useEffect, useState } from 'react'
import {
  AuthError,
  completeConsultation,
  createDoctorLabOrder,
  createDoctorPrescription,
  fetchAppointmentTypes,
  fetchAvailableSlots,
  fetchDoctorAppointments,
  fetchDoctorContext,
  fetchDoctorMembers,
  fetchDoctorPatientView,
  fetchDoctorQueue,
  fetchDoctorVitals,
  fetchHealthPassport,
  fetchLabQueue,
  fetchNameOptions,
  fetchPharmacyQueue,
  fetchPractitionerList,
  getLabTest,
  readIfAllowed,
  saveExamination,
  startConsultation,
} from '../api/frappe'
import { ChevronDown } from './Icons'
import VideoConsult, { canJoinVideo, MEET_DOMAIN } from './VideoConsult'
import { useLang } from '../i18n/LanguageContext'

const SECTIONS = [
  ['queue', 'Today'],
  ['upcoming', 'Upcoming'],
  ['members', 'Members'],
  ['labs', 'Lab orders'],
  ['medicines', 'Medicines'],
  ['services', 'Services'],
  ['trends', 'Health trends'],
  ['alerts', 'Alerts'],
  ['profile', 'Profile'],
]

function localIsoDate() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

function shiftDate(iso, days) {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year, month - 1, day + days)
  const monthText = String(date.getMonth() + 1).padStart(2, '0')
  const dayText = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${monthText}-${dayText}`
}

function clock(value) {
  if (!value) return '—'
  const match = String(value).match(/(\d{1,2}):(\d{2})/)
  if (!match) return String(value)
  return `${match[1].padStart(2, '0')}:${match[2]}`
}

function show(value) {
  if (value == null || value === '') return '—'
  return String(value)
}

function numberIn(value) {
  const match = String(value ?? '').match(/-?\d+(?:\.\d+)?/)
  return match ? Number(match[0]) : null
}

function parseRange(text) {
  const match = String(text ?? '').match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/)
  if (!match) return null
  return { low: Number(match[1]), high: Number(match[2]) }
}

function statusClass(value) {
  return `status status-${String(value || '').toLowerCase().replace(/\s+/g, '-')}`
}

function readNote(note) {
  const text = String(note || '')
  const spo2 = text.match(/SpO2=([0-9.]+)/i)
  const glucose = text.match(/Glucose=([0-9.]+)/i)
  return {
    spo2: spo2 ? spo2[1] : '',
    glucose: glucose ? glucose[1] : '',
  }
}

function bloodPressure(row) {
  if (row?.bp) return row.bp
  if (row?.bp_systolic || row?.bp_diastolic) {
    return `${row.bp_systolic || '—'}/${row.bp_diastolic || '—'}`
  }
  return ''
}

function mergeVitals(rows) {
  const groups = new Map()
  for (const row of rows || []) {
    const key = `${row.signs_date || ''}|${row.signs_time || ''}|${row.name || ''}`
    const sameTime = `${row.signs_date || ''}|${row.signs_time || ''}`
    const bucketKey = row.signs_date && row.signs_time ? sameTime : key
    const current = groups.get(bucketKey) || {
      signs_date: row.signs_date,
      signs_time: row.signs_time,
      temperature: '',
      pulse: '',
      bp: '',
      weight: '',
      bmi: '',
      spo2: '',
      glucose: '',
    }
    if (!current.temperature && row.temperature) current.temperature = row.temperature
    if (!current.pulse && row.pulse) current.pulse = row.pulse
    const pressure = bloodPressure(row)
    if (!current.bp && pressure) current.bp = pressure
    if (!current.weight && Number(row.weight)) current.weight = row.weight
    if (!current.bmi && Number(row.bmi)) current.bmi = row.bmi
    const note = readNote(row.vital_signs_note)
    if (!current.spo2 && note.spo2) current.spo2 = note.spo2
    if (!current.glucose && (note.glucose || row.glucose)) current.glucose = note.glucose || row.glucose
    groups.set(bucketKey, current)
  }
  return [...groups.values()]
}

function pressureHigh(bp) {
  const match = String(bp || '').match(/(\d+)\s*\/\s*(\d+)/)
  if (!match) return false
  return Number(match[1]) >= 140 || Number(match[2]) >= 90
}

function glucoseHigh(value) {
  const reading = numberIn(value)
  if (reading == null) return false
  return reading < 80 || reading > 99
}

function savedId(message, key) {
  if (!message) return ''
  if (typeof message === 'string') return message
  return message[key] || message.name || message.encounter || ''
}

function minutes(value) {
  const match = String(value || '').match(/(\d{1,2}):(\d{2})/)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

function slotTaken(slot, appointments) {
  const start = minutes(slot.from_time)
  if (start == null) return false
  const end = minutes(slot.to_time) ?? start + (Number(slot.duration) || 30)
  return (appointments || []).some((row) => {
    const at = minutes(row.appointment_time)
    if (at == null) return false
    const dur = Number(row.duration) || 15
    return at < end && at + dur > start
  })
}

function slotLines(payload) {
  if (!payload) return []
  if (Array.isArray(payload)) {
    return payload.map((row) => {
      if (typeof row === 'string') return row
      if (row.from_time) return `${clock(row.from_time)}–${clock(row.to_time)}`
      return row.slot_name || row.name || ''
    }).filter(Boolean)
  }
  const details = payload.slot_details || payload.slots || []
  const lines = []
  for (const day of details) {
    const slots = day.avail_slot || day.slots || []
    for (const slot of slots) {
      if (slot?.from_time && !slotTaken(slot, day.appointments)) {
        lines.push(`${clock(slot.from_time)}–${clock(slot.to_time)}`)
      }
    }
  }
  return lines
}

function adviceOf(doc) {
  if (!doc) return ''
  for (const [key, value] of Object.entries(doc)) {
    if (/advice/i.test(key) && typeof value === 'string' && value.trim()) return value
  }
  return ''
}

function matches(query, parts) {
  if (!query) return true
  return parts.filter(Boolean).join(' ').toLowerCase().includes(query)
}

function VitalsTable({ rows, t }) {
  const merged = mergeVitals(rows)
  if (!merged.length) return <p className="empty">{t('No vitals recorded')}</p>
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>{t('Date')}</th>
            <th>{t('Time')}</th>
            <th>{t('Temp')}</th>
            <th>{t('Pulse')}</th>
            <th>{t('BP')}</th>
            <th>{t('SpO2')}</th>
            <th>{t('Glucose')}</th>
            <th>{t('Weight')}</th>
            <th>{t('BMI')}</th>
          </tr>
        </thead>
        <tbody>
          {merged.map((row) => {
            const temp = numberIn(row.temperature)
            const pulse = numberIn(row.pulse)
            return (
              <tr key={`${row.signs_date}-${row.signs_time}`}>
                <td>{show(row.signs_date)}</td>
                <td>{clock(row.signs_time)}</td>
                <td className={temp != null && temp >= 38 ? 'cell-bad' : ''}>{show(row.temperature)}</td>
                <td className={pulse != null && (pulse >= 100 || pulse <= 50) ? 'cell-bad' : ''}>{show(row.pulse)}</td>
                <td className={pressureHigh(row.bp) ? 'cell-bad' : ''}>{show(row.bp)}</td>
                <td>{row.spo2 ? `${row.spo2}%` : '—'}</td>
                <td className={glucoseHigh(row.glucose) ? 'cell-bad' : ''}>
                  {row.glucose ? `${row.glucose} mg/dL` : '—'}
                </td>
                <td>{show(row.weight)}</td>
                <td>{show(row.bmi)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function RecordModal({ title, children, onClose, t }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card doc-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <h2 className="panel-title">{title}</h2>
        {children}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
        </div>
      </div>
    </div>
  )
}

function Chart({
  patient,
  appointment,
  practitioner,
  medicationOptions,
  templateOptions,
  diagnosisOptions,
  onBack,
  onAuthError,
  onChanged,
}) {
  const { t } = useLang()
  const [view, setView] = useState(null)
  const [vitals, setVitals] = useState(null)
  const [visits, setVisits] = useState(null)
  const [encounter, setEncounter] = useState('')
  const [encounterDoc, setEncounterDoc] = useState(null)
  const [labDetail, setLabDetail] = useState(null)
  const [orderDetail, setOrderDetail] = useState(null)
  const [exam, setExam] = useState({ notes: '', diagnosis: '', advice: '' })
  const [rx, setRx] = useState({
    medication: '',
    dosage: '',
    period: '',
    quantity: '5',
    instructions: '',
  })
  const [labTemplate, setLabTemplate] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const [videoOn, setVideoOn] = useState(false)

  async function load() {
    try {
      const [chart, readings, appointments] = await Promise.all([
        fetchDoctorPatientView(patient, appointment),
        fetchDoctorVitals(patient, 10),
        fetchDoctorAppointments({ patient }),
      ])
      setView(chart)
      setVitals(readings)
      setVisits(appointments)
      setEncounter((current) => {
        if (current) return current
        const match = (chart?.encounters || []).find((row) => row.appointment === appointment)
        return match?.name || ''
      })
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient, appointment])

  useEffect(() => {
    if (!encounter) {
      setEncounterDoc(null)
      return
    }
    let cancelled = false
    readIfAllowed('Patient Encounter', encounter)
      .then((result) => {
        if (!cancelled) setEncounterDoc(result.doc)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof AuthError) onAuthError()
        else setError(err.message)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounter])

  async function run(action, work, success) {
    setBusy(action)
    setError('')
    setNotice('')
    try {
      const message = await work()
      setNotice(success(message))
      await load()
      onChanged()
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const profile = view?.patient
  const visit = view?.appointment
  const closed = visit && (visit.status === 'Closed' || visit.journey_status === 'Completed')
  const diagnoses = (encounterDoc?.diagnosis || []).map((row) => row.diagnosis).filter(Boolean)

  return (
    <section className="panel">
      <div className="detail-head">
        <h2 className="panel-title detail-title">
          <span className="detail-kicker">{t('Member chart')}</span>
          {profile?.patient_name || patient}
        </h2>
        <button type="button" className="btn-secondary" onClick={onBack}>{t('Back')}</button>
      </div>

      {error && <p className="login-error" role="alert">{error}</p>}
      {notice && <p className="form-ok" role="status">{notice}</p>}
      {!view ? <p className="empty">{t('Loading…')}</p> : (
        <>
          <div className="detail-facts">
            <span><strong>{t('ID')}:</strong> {show(profile?.name)}</span>
            <span><strong>{t('Gender')}:</strong> {show(profile?.sex)}</span>
            <span><strong>{t('DOB')}:</strong> {show(profile?.dob)}</span>
            <span><strong>{t('Mobile')}:</strong> {show(profile?.mobile)}</span>
            <span><strong>{t('Email')}:</strong> {show(profile?.email)}</span>
            <span><strong>{t('Company')}:</strong> {show(profile?.company)}</span>
            <span><strong>{t('Blood group')}:</strong> {show(profile?.blood_group)}</span>
            {profile?.uid && <span><strong>{t('UID')}:</strong> {profile.uid}</span>}
          </div>

          {visit && (
            <div className="detail-facts">
              <span><strong>{t('Visit')}:</strong> {visit.name}</span>
              <span><strong>{t('Date')}:</strong> {show(visit.appointment_date)} {clock(visit.appointment_time)}</span>
              <span><strong>{t('Type')}:</strong> {show(visit.appointment_type)}</span>
              <span><strong>{t('Visit mode')}:</strong> {visit.visit_mode === 'Video' ? t('Video consultation') : t('Clinic visit')}</span>
              <span><strong>{t('Status')}:</strong> <span className={statusClass(visit.status)}>{t(visit.status || '—')}</span></span>
              {visit.practitioner_name && (
                <span><strong>{t('Wellness Practitioner')}:</strong> {visit.practitioner_name}</span>
              )}
            </div>
          )}

          {canJoinVideo(visit) && (
            videoOn ? (
              <VideoConsult
                room={visit.video_room}
                host={visit.video_host || MEET_DOMAIN}
                displayName={visit.practitioner_name || practitioner || t('Wellness Practitioner')}
                onClose={() => setVideoOn(false)}
                t={t}
              />
            ) : (
              <div className="doc-actions">
                <button type="button" className="btn-primary" onClick={() => setVideoOn(true)}>{t('Join video')}</button>
              </div>
            )
          )}

          {appointment && !closed && (
            <div className="doc-actions">
              {!(view.encounters || []).some((row) => row.appointment === appointment) && (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={Boolean(busy)}
                  onClick={() => run('start', () => startConsultation(appointment), (message) => {
                    const name = savedId(message, 'encounter')
                    if (name) setEncounter(name)
                    return name ? `${t('Consultation started')} · ${name}` : t('Consultation started')
                  })}
                >
                  {busy === 'start' ? t('Saving…') : t('Start consultation')}
                </button>
              )}
              {encounter && !confirmClose && (
                <button type="button" className="btn-secondary" disabled={Boolean(busy)} onClick={() => setConfirmClose(true)}>
                  {t('Complete consultation')}
                </button>
              )}
              {confirmClose && (
                <>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={Boolean(busy)}
                    onClick={() => run('complete', () => completeConsultation({ appointment, encounter }), () => {
                      setConfirmClose(false)
                      return t('Consultation completed')
                    })}
                  >
                    {busy === 'complete' ? t('Saving…') : t('Close this visit')}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setConfirmClose(false)}>{t('Keep open')}</button>
                </>
              )}
            </div>
          )}

          <div className="detail-grid">
            <div>
              <h3 className="detail-sub">{t('Vitals & Measurements')}</h3>
              {vitals === null ? <p className="empty">{t('Loading…')}</p> : <VitalsTable rows={vitals} t={t} />}
            </div>
            <div>
              <h3 className="detail-sub">{t('Medical history')}</h3>
              {(view.encounters || []).length === 0 ? <p className="empty">{t('No consultations yet')}</p> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Encounter')}</th>
                        <th>{t('Date')}</th>
                        <th>{t('Wellness Practitioner')}</th>
                        <th>{t('Visit')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.encounters.map((row) => (
                        <tr
                          key={row.name}
                          className="row-click"
                          onClick={() => setEncounter(row.name)}
                        >
                          <td>{row.name}</td>
                          <td>{show(row.encounter_date)}</td>
                          <td>{show(row.practitioner_name)}</td>
                          <td>{show(row.appointment)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {encounterDoc && (
                <div className="detail-facts detail-facts-column">
                  <span><strong>{t('Encounter')}:</strong> {encounterDoc.name}</span>
                  {encounterDoc.encounter_comment && (
                    <span><strong>{t('Notes')}:</strong> {encounterDoc.encounter_comment}</span>
                  )}
                  {diagnoses.length > 0 && (
                    <span><strong>{t('Diagnosis')}:</strong> {diagnoses.join(', ')}</span>
                  )}
                  {adviceOf(encounterDoc) && (
                    <span><strong>{t('Advice')}:</strong> {adviceOf(encounterDoc)}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="detail-grid">
            <div>
              <h3 className="detail-sub">{t('Prescriptions')}</h3>
              {(view.prescriptions || []).length === 0 ? <p className="empty">{t('No prescriptions')}</p> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Order')}</th>
                        <th>{t('Medication')}</th>
                        <th>{t('Status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.prescriptions.map((row) => (
                        <tr key={row.name} className="row-click" onClick={() => setOrderDetail(row.name)}>
                          <td>{row.name}</td>
                          <td>{show(row.medication_name)}</td>
                          <td><span className={statusClass(row.pharmacy_status)}>{t(row.pharmacy_status || '—')}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div>
              <h3 className="detail-sub">{t('Lab tests')}</h3>
              {(view.lab_tests || []).length === 0 ? <p className="empty">{t('No lab tests')}</p> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Order')}</th>
                        <th>{t('Template')}</th>
                        <th>{t('Status')}</th>
                        <th>{t('Date')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.lab_tests.map((row) => (
                        <tr key={row.name} className="row-click" onClick={() => setLabDetail(row.name)}>
                          <td>{row.name}</td>
                          <td>{show(row.lab_test_name || row.template)}</td>
                          <td><span className={statusClass(row.status)}>{t(row.status || '—')}</span></td>
                          <td>{show(row.result_date || row.date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <h3 className="detail-sub">{t('Follow-up appointments')}</h3>
          {visits === null ? <p className="empty">{t('Loading…')}</p> : visits.length === 0 ? (
            <p className="empty">{t('No appointments')}</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('Visit')}</th>
                    <th>{t('Date')}</th>
                    <th>{t('Time')}</th>
                    <th>{t('Type')}</th>
                    <th>{t('Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visits.map((row) => (
                    <tr key={row.name}>
                      <td>{row.name}</td>
                      <td>{show(row.appointment_date)}</td>
                      <td>{clock(row.appointment_time)}</td>
                      <td>{show(row.appointment_type)}{row.visit_mode === 'Video' ? ` · ${t('Video')}` : ''}</td>
                      <td><span className={statusClass(row.journey_status || row.status)}>{t(row.journey_status || row.status || '—')}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(view.files || []).length > 0 && (
            <>
              <h3 className="detail-sub">{t('Files')}</h3>
              <ul className="alert-list">
                {view.files.map((file) => (
                  <li key={file.name || file.file_url} className="alert-item">{file.file_name || file.name || file.file_url}</li>
                ))}
              </ul>
            </>
          )}

          <div className="doc-forms">
            <form
              className="doc-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!encounter) {
                  setError(t('Start the consultation before saving the examination'))
                  return
                }
                if (!exam.notes && !exam.diagnosis && !exam.advice) {
                  setError(t('Add a note, diagnosis, or advice'))
                  return
                }
                run('exam', () => saveExamination({ encounter, ...exam }), () => t('Examination saved'))
              }}
            >
              <h3>{t('Examination')}</h3>
              <label className="field">
                <span>{t('Encounter')}</span>
                <select value={encounter} onChange={(event) => setEncounter(event.target.value)}>
                  <option value="">{t('— Select encounter —')}</option>
                  {(view.encounters || []).map((row) => (
                    <option key={row.name} value={row.name}>
                      {row.name} · {row.encounter_date || ''}
                    </option>
                  ))}
                  {encounter && !(view.encounters || []).some((row) => row.name === encounter) && (
                    <option value={encounter}>{encounter}</option>
                  )}
                </select>
              </label>
              <label className="field">
                <span>{t('Notes')}</span>
                <textarea value={exam.notes} onChange={(event) => setExam({ ...exam, notes: event.target.value })} />
              </label>
              <label className="field">
                <span>{t('Diagnosis')}</span>
                <input
                  list="doctor-diagnoses"
                  value={exam.diagnosis}
                  placeholder={t('Type 2 Diabetes')}
                  onChange={(event) => setExam({ ...exam, diagnosis: event.target.value })}
                />
                <datalist id="doctor-diagnoses">
                  {diagnosisOptions.map((name) => <option key={name} value={name} />)}
                </datalist>
              </label>
              <label className="field">
                <span>{t('Advice')}</span>
                <textarea value={exam.advice} onChange={(event) => setExam({ ...exam, advice: event.target.value })} />
              </label>
              <button type="submit" className="btn-primary" disabled={Boolean(busy)}>
                {busy === 'exam' ? t('Saving…') : t('Save examination')}
              </button>
            </form>

            <form
              className="doc-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!rx.medication.trim()) {
                  setError(t('Medication is required'))
                  return
                }
                if (!rx.quantity || Number(rx.quantity) <= 0) {
                  setError(t('Quantity is required'))
                  return
                }
                run('rx', () => createDoctorPrescription({
                  patient,
                  medication: rx.medication.trim(),
                  dosage: rx.dosage.trim(),
                  period: rx.period.trim(),
                  quantity: Number(rx.quantity),
                  instructions: rx.instructions.trim(),
                  appointment,
                  encounter,
                }), (message) => {
                  const name = savedId(message, 'prescription')
                  return name ? `${t('Prescription saved')} · ${name}` : t('Prescription saved')
                })
              }}
            >
              <h3>{t('Prescription')}</h3>
              <label className="field">
                <span>{t('Medication')}</span>
                <input
                  list="doctor-medications"
                  value={rx.medication}
                  placeholder="Cetirizine 10 mg"
                  onChange={(event) => setRx({ ...rx, medication: event.target.value })}
                  required
                />
                <datalist id="doctor-medications">
                  {medicationOptions.map((name) => <option key={name} value={name} />)}
                </datalist>
              </label>
              <label className="field">
                <span>{t('Dosage')}</span>
                <input
                  value={rx.dosage}
                  placeholder={t('1 tablet at night')}
                  onChange={(event) => setRx({ ...rx, dosage: event.target.value })}
                />
              </label>
              <label className="field">
                <span>{t('Period')}</span>
                <input
                  value={rx.period}
                  placeholder={t('5 days')}
                  onChange={(event) => setRx({ ...rx, period: event.target.value })}
                />
              </label>
              <label className="field">
                <span>{t('Quantity')}</span>
                <input
                  type="number"
                  min="1"
                  value={rx.quantity}
                  onChange={(event) => setRx({ ...rx, quantity: event.target.value })}
                />
              </label>
              <label className="field">
                <span>{t('Instructions')}</span>
                <input
                  value={rx.instructions}
                  placeholder={t('After food')}
                  onChange={(event) => setRx({ ...rx, instructions: event.target.value })}
                />
              </label>
              <button type="submit" className="btn-primary" disabled={Boolean(busy)}>
                {busy === 'rx' ? t('Saving…') : t('Create prescription')}
              </button>
            </form>

            <form
              className="doc-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!labTemplate.trim()) {
                  setError(t('Lab template is required'))
                  return
                }
                run('lab', () => createDoctorLabOrder({
                  patient,
                  template: labTemplate.trim(),
                  appointment,
                  practitioner,
                }), (message) => {
                  const name = savedId(message, 'lab_test')
                  return name ? `${t('Lab order saved')} · ${name}` : t('Lab order saved')
                })
              }}
            >
              <h3>{t('Lab order')}</h3>
              <label className="field">
                <span>{t('Template')}</span>
                <input
                  list="doctor-lab-templates"
                  value={labTemplate}
                  placeholder="DTX (Blood Glucose)"
                  onChange={(event) => setLabTemplate(event.target.value)}
                  required
                />
                <datalist id="doctor-lab-templates">
                  {templateOptions.map((name) => <option key={name} value={name} />)}
                </datalist>
              </label>
              <button type="submit" className="btn-primary" disabled={Boolean(busy)}>
                {busy === 'lab' ? t('Saving…') : t('Create lab order')}
              </button>
            </form>
          </div>
        </>
      )}

      {labDetail && (
        <LabDetail name={labDetail} onClose={() => setLabDetail(null)} onAuthError={onAuthError} />
      )}
      {orderDetail && (
        <OrderDetail name={orderDetail} onClose={() => setOrderDetail(null)} onAuthError={onAuthError} />
      )}
    </section>
  )
}

function LabDetail({ name, onClose, onAuthError }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getLabTest(name)
      .then(setRecord)
      .catch((err) => {
        if (err instanceof AuthError) onAuthError()
        else setError(err.message)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])

  const items = record?.normal_test_items || []
  return (
    <RecordModal title={t('Lab test')} onClose={onClose} t={t}>
      {error && <p className="login-error">{error}</p>}
      {!record && !error ? <p className="empty">{t('Loading…')}</p> : record && (
        <>
          <div className="detail-facts detail-facts-column">
            <span><strong>{t('Order')}:</strong> {record.name}</span>
            <span><strong>{t('Member')}:</strong> {record.patient_name || record.patient}</span>
            <span><strong>{t('Template')}:</strong> {record.lab_test_name || record.template}</span>
            <span><strong>{t('Status')}:</strong> {t(record.status || '—')}</span>
            <span><strong>{t('Date')}:</strong> {show(record.result_date || record.date)}</span>
          </div>
          {items.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('Result')}</th>
                    <th>{t('Value')}</th>
                    <th>{t('Normal range')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const range = parseRange(item.normal_range)
                    const value = numberIn(item.result_value)
                    const out = range && value != null && (value < range.low || value > range.high)
                    return (
                      <tr key={item.name}>
                        <td>{show(item.lab_test_name)}</td>
                        <td className={out ? 'cell-bad' : ''}>{show(item.result_value)}</td>
                        <td>{show(item.normal_range)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </RecordModal>
  )
}

function OrderDetail({ name, onClose, onAuthError }) {
  const { t } = useLang()
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    readIfAllowed('Wellscreen Pharmacy Order', name)
      .then((result) => {
        if (result.denied) setError(t('This login cannot open that order'))
        else setRecord(result.doc)
      })
      .catch((err) => {
        if (err instanceof AuthError) onAuthError()
        else setError(err.message)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])

  return (
    <RecordModal title={t('Prescription')} onClose={onClose} t={t}>
      {error && <p className="login-error">{error}</p>}
      {!record && !error ? <p className="empty">{t('Loading…')}</p> : record && (
        <div className="detail-facts detail-facts-column">
          <span><strong>{t('Order')}:</strong> {record.name}</span>
          <span><strong>{t('Member')}:</strong> {record.patient_name || record.patient}</span>
          <span><strong>{t('Medication')}:</strong> {show(record.medication_name || record.medication)}</span>
          <span><strong>{t('Dosage')}:</strong> {show(record.dosage)}</span>
          <span><strong>{t('Period')}:</strong> {show(record.period)}</span>
          <span><strong>{t('Quantity')}:</strong> {show(record.quantity)}</span>
          <span><strong>{t('Instructions')}:</strong> {show(record.instructions)}</span>
          <span><strong>{t('Status')}:</strong> {t(record.pharmacy_status || '—')}</span>
          <span><strong>{t('Visit')}:</strong> {show(record.appointment)}</span>
          <span><strong>{t('Encounter')}:</strong> {show(record.encounter)}</span>
          {record.verified_by && <span><strong>{t('Verified by')}:</strong> {record.verified_by}</span>}
          {record.dispensed_by && <span><strong>{t('Dispensed by')}:</strong> {record.dispensed_by}</span>}
          {record.remarks && <span><strong>{t('Remarks')}:</strong> {record.remarks}</span>}
        </div>
      )}
    </RecordModal>
  )
}

export default function DoctorPage({ search, onAuthError }) {
  const { t } = useLang()
  const today = localIsoDate()
  const [section, setSection] = useState('queue')
  const [ctx, setCtx] = useState(null)
  const [practitioner, setPractitioner] = useState('')
  const [date, setDate] = useState(today)
  const [upcomingDate, setUpcomingDate] = useState(shiftDate(today, 6))
  const [slotDate, setSlotDate] = useState(shiftDate(today, 6))
  const [queue, setQueue] = useState(null)
  const [upcoming, setUpcoming] = useState(null)
  const [members, setMembers] = useState(null)
  const [labs, setLabs] = useState(null)
  const [labStatus, setLabStatus] = useState('Draft')
  const [orders, setOrders] = useState(null)
  const [services, setServices] = useState(null)
  const [alerts, setAlerts] = useState(null)
  const [colleagues, setColleagues] = useState(null)
  const [profileDoc, setProfileDoc] = useState(null)
  const [slots, setSlots] = useState(null)
  const [passportPatient, setPassportPatient] = useState('')
  const [passport, setPassport] = useState(null)
  const [chart, setChart] = useState(null)
  const [labDetail, setLabDetail] = useState(null)
  const [orderDetail, setOrderDetail] = useState(null)
  const [diagnosisOptions, setDiagnosisOptions] = useState([])
  const [error, setError] = useState('')

  const practitioners = ctx?.practitioners || []
  const current = practitioners.find((row) => row.name === practitioner) || null
  const company = current?.company || ''
  const query = search.trim().toLowerCase()

  useEffect(() => {
    let cancelled = false
    fetchDoctorContext(today)
      .then((context) => {
        if (cancelled) return
        setCtx(context)
        setPractitioner(context.selected?.name || '')
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof AuthError) onAuthError()
        else setError(err.message)
      })
    fetchNameOptions('Diagnosis').then(setDiagnosisOptions).catch(() => {})
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!practitioner) return
    let cancelled = false
    setError('')
    Promise.all([
      fetchDoctorQueue(practitioner, date),
      fetchLabQueue(labStatus),
      fetchPharmacyQueue(company),
      fetchAppointmentTypes(),
    ]).then(([queueRows, labRows, orderRows, typeRows]) => {
      if (cancelled) return
      setQueue(queueRows)
      setLabs(labRows)
      setOrders(orderRows)
      setServices(typeRows)
    }).catch((err) => {
      if (cancelled) return
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practitioner, date, company, labStatus])

  useEffect(() => {
    if (section !== 'upcoming' || !practitioner) return
    let cancelled = false
    setUpcoming(null)
    fetchDoctorAppointments({ practitioner, date: upcomingDate })
      .then((rows) => { if (!cancelled) setUpcoming(rows) })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof AuthError) onAuthError()
        else setError(err.message)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, practitioner, upcomingDate])

  useEffect(() => {
    if (section !== 'members' && section !== 'trends') return
    if (!ctx) return
    let cancelled = false
    fetchDoctorMembers(company)
      .then((rows) => { if (!cancelled) setMembers(rows) })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof AuthError) onAuthError()
        else setError(err.message)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, company, ctx])

  useEffect(() => {
    if (section !== 'alerts') return
    let cancelled = false
    setAlerts(null)
    fetchLabQueue('')
      .then((rows) => Promise.all(rows.map(async (row) => {
        try {
          return await getLabTest(row.name)
        } catch (err) {
          if (err instanceof AuthError) throw err
          return null
        }
      })))
      .then((details) => {
      if (cancelled) return
      const ranges = {}
      for (const doc of details) {
        if (!doc) continue
        for (const item of doc.normal_test_items || []) {
          const range = parseRange(item.normal_range)
          const key = doc.template || item.lab_test_name
          if (range && key) ranges[key] = range
        }
      }
      const found = []
      for (const doc of details) {
        if (!doc) continue
        for (const item of doc.normal_test_items || []) {
          if (item.result_value == null || item.result_value === '') continue
          const range = parseRange(item.normal_range) || ranges[doc.template] || ranges[item.lab_test_name]
          const value = numberIn(item.result_value)
          if (!range || value == null) continue
          if (value < range.low || value > range.high) {
            found.push({
              name: doc.name,
              patient: doc.patient_name || doc.patient,
              template: doc.lab_test_name || doc.template,
              value: item.result_value,
              range: item.normal_range || `${range.low}-${range.high}`,
              status: doc.status,
            })
          }
        }
      }
      setAlerts(found)
    }).catch((err) => {
      if (cancelled) return
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section])

  useEffect(() => {
    if (section !== 'profile' || !practitioner) return
    let cancelled = false
    setSlots(null)
    Promise.all([
      fetchPractitionerList(company),
      readIfAllowed('Healthcare Practitioner', practitioner),
      fetchAvailableSlots(practitioner, slotDate),
    ]).then(([people, record, slotResult]) => {
      if (cancelled) return
      setColleagues(people)
      setProfileDoc(record.doc)
      setSlots(slotResult)
    }).catch((err) => {
      if (cancelled) return
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, practitioner, company, slotDate])

  function openChart(nextPatient, nextAppointment) {
    setChart({ patient: nextPatient, appointment: nextAppointment || '' })
  }

  function refreshLists() {
    if (!practitioner) return
    fetchDoctorQueue(practitioner, date).then(setQueue).catch(() => {})
    fetchLabQueue(labStatus).then(setLabs).catch(() => {})
    fetchPharmacyQueue(company).then(setOrders).catch(() => {})
  }

  const medicationOptions = [...new Set((orders || []).map((row) => row.medication_name).filter(Boolean))]
  const templateOptions = [...new Set((labs || []).map((row) => row.template || row.lab_test_name).filter(Boolean))]
  const visibleQueue = (queue || []).filter((row) => matches(query, [
    row.name, row.patient, row.patient_name, row.appointment_type, row.status, row.queue_label,
  ]))
  const visibleMembers = (members || []).filter((row) => matches(query, [
    row.name, row.patient_name, row.mobile, row.email, row.uid,
  ]))
  const visibleLabs = (labs || []).filter((row) => matches(query, [
    row.name, row.patient, row.patient_name, row.template, row.lab_test_name, row.status,
  ]))
  const visibleOrders = (orders || []).filter((row) => matches(query, [
    row.name, row.patient, row.patient_name, row.medication_name, row.pharmacy_status,
  ]))
  const waiting = (queue || []).filter((row) => row.vitals_ready === false)

  if (chart) {
    return (
      <Chart
        key={`${chart.patient}:${chart.appointment}`}
        patient={chart.patient}
        appointment={chart.appointment}
        practitioner={practitioner}
        medicationOptions={medicationOptions}
        templateOptions={templateOptions}
        diagnosisOptions={diagnosisOptions}
        onBack={() => setChart(null)}
        onAuthError={onAuthError}
        onChanged={refreshLists}
      />
    )
  }

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('Doctor')}</h2>
        <div className="chip-select">
          <select
            aria-label={t('Wellness Practitioner')}
            value={practitioner}
            onChange={(event) => setPractitioner(event.target.value)}
          >
            {practitioners.length === 0 && <option value="">{t('Loading…')}</option>}
            {practitioners.map((row) => (
              <option key={row.name} value={row.name}>
                {row.practitioner_name}{row.company ? ` — ${row.company}` : ''}
              </option>
            ))}
          </select>
          <ChevronDown />
        </div>
      </div>

      <div className="master-pills">
        {SECTIONS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={section === key ? 'active' : ''}
            onClick={() => setSection(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {error && <p className="login-error" role="alert">{error}</p>}
      {!ctx ? <p className="empty">{t('Loading…')}</p> : !practitioner ? (
        <p className="empty">{t('No practitioner is linked to this login')}</p>
      ) : (
        <>
          {section === 'queue' && (
            <>
              <div className="patients-toolbar">
                <label className="field doc-date">
                  <span>{t('Date')}</span>
                  <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                </label>
                <p className="detail-note">
                  {t('Visits')}: {queue ? queue.length : '…'}
                  {' · '}
                  {t('Vitals ready')}: {queue ? queue.filter((row) => row.vitals_ready).length : '…'}
                </p>
              </div>
              {queue === null ? <p className="empty">{t('Loading…')}</p> : visibleQueue.length === 0 ? (
                <p className="empty">{t('No appointments on this day')}</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Time')}</th>
                        <th>{t('Member')}</th>
                        <th>{t('Type')}</th>
                        <th>{t('Status')}</th>
                        <th>{t('Vitals')}</th>
                        <th>{t('Visit')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleQueue.map((row) => (
                        <tr key={row.name} className="row-click" onClick={() => openChart(row.patient, row.name)}>
                          <td>{clock(row.appointment_time)}</td>
                          <td>{row.patient_name || row.patient}</td>
                          <td>{show(row.appointment_type)}{row.visit_mode === 'Video' ? ` · ${t('Video')}` : ''}</td>
                          <td><span className={statusClass(row.queue_label || row.journey_status || row.status)}>{t(row.queue_label || row.journey_status || row.status || '—')}</span></td>
                          <td>
                            <span className={statusClass(row.vitals_ready ? 'completed' : 'draft')}>
                              {row.vitals_ready ? t('Vitals ready') : t('Vitals waiting')}
                            </span>
                          </td>
                          <td>{row.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {section === 'upcoming' && (
            <>
              <label className="field doc-date">
                <span>{t('Date')}</span>
                <input type="date" value={upcomingDate} onChange={(event) => setUpcomingDate(event.target.value)} />
              </label>
              {upcoming === null ? <p className="empty">{t('Loading…')}</p> : upcoming.length === 0 ? (
                <p className="empty">{t('No appointments on this day')}</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Time')}</th>
                        <th>{t('Member')}</th>
                        <th>{t('Type')}</th>
                        <th>{t('Status')}</th>
                        <th>{t('Visit')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {upcoming.filter((row) => matches(query, [row.patient, row.patient_name, row.name, row.status])).map((row) => (
                        <tr key={row.name} className="row-click" onClick={() => openChart(row.patient, row.name)}>
                          <td>{clock(row.appointment_time)}</td>
                          <td>{row.patient_name || row.patient}</td>
                          <td>{show(row.appointment_type)}{row.visit_mode === 'Video' ? ` · ${t('Video')}` : ''}</td>
                          <td><span className={statusClass(row.journey_status || row.status)}>{t(row.journey_status || row.status || '—')}</span></td>
                          <td>{row.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {section === 'members' && (
            members === null ? <p className="empty">{t('Loading members…')}</p> : visibleMembers.length === 0 ? (
              <p className="empty">{t('No members found')}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Name')}</th>
                      <th>{t('Gender')}</th>
                      <th>{t('DOB')}</th>
                      <th>{t('Mobile')}</th>
                      <th>{t('Email')}</th>
                      <th>{t('Company')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMembers.map((row) => (
                      <tr key={row.name} className="row-click" onClick={() => openChart(row.name, '')}>
                        <td>{row.patient_name || row.name}</td>
                        <td>{show(row.sex)}</td>
                        <td>{show(row.dob)}</td>
                        <td>{show(row.mobile)}</td>
                        <td>{show(row.email)}</td>
                        <td>{show(row.company)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {section === 'labs' && (
            <>
              <div className="chip-select" style={{ marginBottom: 14 }}>
                <select aria-label={t('Status')} value={labStatus} onChange={(event) => setLabStatus(event.target.value)}>
                  {['', 'Draft', 'Completed'].map((value) => (
                    <option key={value || 'all'} value={value}>{value ? t(value) : t('All statuses')}</option>
                  ))}
                </select>
                <ChevronDown />
              </div>
              {labs === null ? <p className="empty">{t('Loading…')}</p> : visibleLabs.length === 0 ? (
                <p className="empty">{t('No lab orders')}</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Order')}</th>
                        <th>{t('Member')}</th>
                        <th>{t('Template')}</th>
                        <th>{t('Status')}</th>
                        <th>{t('Date')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLabs.map((row) => (
                        <tr key={row.name} className="row-click" onClick={() => setLabDetail(row.name)}>
                          <td>{row.name}</td>
                          <td>{row.patient_name || row.patient}</td>
                          <td>{show(row.lab_test_name || row.template)}</td>
                          <td><span className={statusClass(row.status)}>{t(row.status || '—')}</span></td>
                          <td>{show(row.date)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {section === 'medicines' && (
            orders === null ? <p className="empty">{t('Loading…')}</p> : visibleOrders.length === 0 ? (
              <p className="empty">{t('No open prescriptions')}</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Order')}</th>
                      <th>{t('Member')}</th>
                      <th>{t('Medication')}</th>
                      <th>{t('Dosage')}</th>
                      <th>{t('Quantity')}</th>
                      <th>{t('Status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleOrders.map((row) => (
                      <tr key={row.name} className="row-click" onClick={() => setOrderDetail(row.name)}>
                        <td>{row.name}</td>
                        <td>{row.patient_name || row.patient}</td>
                        <td>{show(row.medication_name)}</td>
                        <td>{show(row.dosage)}</td>
                        <td>{show(row.quantity)}</td>
                        <td><span className={statusClass(row.pharmacy_status)}>{t(row.pharmacy_status || '—')}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {section === 'services' && (
            services === null ? <p className="empty">{t('Loading…')}</p> : services.length === 0 ? (
              <p className="empty">{t('No wellness services')}</p>
            ) : (
              <ul className="alert-list">
                {services.filter((row) => matches(query, [row.name])).map((row) => (
                  <li key={row.name} className="alert-item">
                    <div className="alert-head"><strong>{row.name}</strong></div>
                  </li>
                ))}
              </ul>
            )
          )}

          {section === 'trends' && (
            <>
              <div className="patients-toolbar">
                <label className="field doc-date">
                  <span>{t('Member')}</span>
                  <select
                    value={passportPatient}
                    onChange={(event) => {
                      setPassportPatient(event.target.value)
                      setPassport(null)
                    }}
                  >
                    <option value="">{t('— Select member —')}</option>
                    {(members || []).map((row) => (
                      <option key={row.name} value={row.name}>{row.patient_name || row.name}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!passportPatient}
                  onClick={() => {
                    setPassport(null)
                    setError('')
                    fetchHealthPassport(passportPatient)
                      .then(setPassport)
                      .catch((err) => {
                        if (err instanceof AuthError) onAuthError()
                        else setError(err.message)
                      })
                  }}
                >
                  {t('Open health passport')}
                </button>
              </div>
              {passport && (
                <>
                  <div className="detail-facts">
                    <span><strong>{t('Member')}:</strong> {passport.patient?.patient_name || passport.patient?.name}</span>
                    <span><strong>{t('Vitals')}:</strong> {(passport.vitals || []).length}</span>
                    <span><strong>{t('Consultations')}:</strong> {(passport.encounters || []).length}</span>
                    <span><strong>{t('Prescriptions')}:</strong> {(passport.prescriptions || []).length}</span>
                    <span><strong>{t('Lab tests')}:</strong> {(passport.lab_tests || []).length}</span>
                  </div>
                  <h3 className="detail-sub">{t('Vitals & Measurements')}</h3>
                  <VitalsTable rows={passport.vitals} t={t} />
                  <h3 className="detail-sub">{t('Lab tests')}</h3>
                  {(passport.lab_tests || []).length === 0 ? <p className="empty">{t('No lab tests')}</p> : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>{t('Order')}</th>
                            <th>{t('Template')}</th>
                            <th>{t('Status')}</th>
                            <th>{t('Date')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {passport.lab_tests.map((row) => (
                            <tr key={row.name} className="row-click" onClick={() => setLabDetail(row.name)}>
                              <td>{row.name}</td>
                              <td>{show(row.lab_test_name || row.template)}</td>
                              <td>{t(row.status || '—')}</td>
                              <td>{show(row.result_date || row.date)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {section === 'alerts' && (
            <>
              <h3 className="detail-sub">{t('Lab results outside the normal range')}</h3>
              {alerts === null ? <p className="empty">{t('Loading…')}</p> : alerts.length === 0 ? (
                <p className="empty">{t('No out-of-range lab results')}</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Member')}</th>
                        <th>{t('Template')}</th>
                        <th>{t('Value')}</th>
                        <th>{t('Normal range')}</th>
                        <th>{t('Status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alerts.filter((row) => matches(query, [row.patient, row.template, row.name])).map((row) => (
                        <tr key={`${row.name}-${row.value}`} className="row-click" onClick={() => setLabDetail(row.name)}>
                          <td>{row.patient}</td>
                          <td>{row.template}</td>
                          <td className="cell-bad">{row.value}</td>
                          <td>{row.range}</td>
                          <td>{t(row.status || '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <h3 className="detail-sub">{t('Waiting for vitals')}</h3>
              {waiting.length === 0 ? <p className="empty">{t('Every visit on this day has vitals')}</p> : (
                <ul className="alert-list">
                  {waiting.map((row) => (
                    <li key={row.name} className="alert-item">
                      <button type="button" className="linkish" onClick={() => openChart(row.patient, row.name)}>
                        <strong>{row.patient_name || row.patient}</strong>
                        {' · '}
                        {clock(row.appointment_time)}
                        {' · '}
                        {row.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {section === 'profile' && current && (
            <>
              <div className="detail-facts">
                <span><strong>{t('Name')}:</strong> {current.practitioner_name}</span>
                <span><strong>{t('ID')}:</strong> {current.name}</span>
                <span><strong>{t('Company')}:</strong> {show(current.company)}</span>
                <span><strong>{t('Department')}:</strong> {show(profileDoc?.department || current.department)}</span>
                <span><strong>{t('User')}:</strong> {show(current.user_id)}</span>
                {profileDoc?.status && <span><strong>{t('Status')}:</strong> {t(profileDoc.status)}</span>}
                {profileDoc?.mobile_phone && <span><strong>{t('Mobile')}:</strong> {profileDoc.mobile_phone}</span>}
              </div>
              <label className="field doc-date">
                <span>{t('Schedule date')}</span>
                <input type="date" value={slotDate} onChange={(event) => setSlotDate(event.target.value)} />
              </label>
              {slots === null ? <p className="empty">{t('Loading…')}</p> : slots.error ? (
                <p className="detail-note">{slots.error}</p>
              ) : slotLines(slots.slots).length === 0 ? (
                <p className="empty">{t('No open slots')}</p>
              ) : (
                <ul className="alert-list">
                  {slotLines(slots.slots).map((line) => <li key={line} className="alert-item">{line}</li>)}
                </ul>
              )}
              <h3 className="detail-sub">{t('Practitioners')}</h3>
              {colleagues === null ? <p className="empty">{t('Loading…')}</p> : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t('Name')}</th>
                        <th>{t('Department')}</th>
                        <th>{t('Company')}</th>
                        <th>{t('User')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {colleagues.map((row) => (
                        <tr key={row.name}>
                          <td>{row.practitioner_name}</td>
                          <td>{show(row.department)}</td>
                          <td>{show(row.company)}</td>
                          <td>{show(row.user_id)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}

      {labDetail && <LabDetail name={labDetail} onClose={() => setLabDetail(null)} onAuthError={onAuthError} />}
      {orderDetail && <OrderDetail name={orderDetail} onClose={() => setOrderDetail(null)} onAuthError={onAuthError} />}
    </section>
  )
}
