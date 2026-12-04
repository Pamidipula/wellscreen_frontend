import { useEffect, useState } from 'react'
import {
  AuthError,
  bookMyAppointment,
  fetchAppointmentTypes,
  fetchAvailableSlots,
  fetchDoctorAppointments,
  fetchDoctorMembers,
  fetchHealthPassport,
  fetchPractitionerList,
  fetchSessionPassport,
  getLabTest,
  PermissionError,
  submitMyVitals,
  updateMyProfile,
} from '../api/frappe'
import { ChevronDown } from './Icons'
import VideoConsult, { canJoinVideo, MEET_DOMAIN } from './VideoConsult'
import { useLang } from '../i18n/LanguageContext'

const SECTIONS = [
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['vitals', 'Vitals & Measurements'],
  ['medicines', 'Medicines'],
  ['labs', 'Lab tests'],
  ['book', 'Book'],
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

function statusClass(value) {
  return `status status-${String(value || '').toLowerCase().replace(/\s+/g, '-')}`
}

function readNote(note) {
  const text = String(note || '')
  const spo2 = text.match(/SpO2=([0-9.]+)/i)
  const glucose = text.match(/Glucose=([0-9.]+)/i)
  return { spo2: spo2 ? spo2[1] : '', glucose: glucose ? glucose[1] : '' }
}

function bloodPressure(row) {
  if (row?.bp) return row.bp
  if (row?.bp_systolic || row?.bp_diastolic) return `${row.bp_systolic || '—'}/${row.bp_diastolic || '—'}`
  return ''
}

function mergeVitals(rows) {
  const groups = new Map()
  for (const row of rows || []) {
    const key = `${row.signs_date || ''}|${row.signs_time || ''}`
    const current = groups.get(key) || {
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
    groups.set(key, current)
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

function matches(query, parts) {
  if (!query) return true
  return parts.filter(Boolean).join(' ').toLowerCase().includes(query)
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
  if (!payload || !Array.isArray(payload.slot_details || payload.slots || payload)) return []
  const details = Array.isArray(payload) ? payload : (payload.slot_details || payload.slots || [])
  const lines = []
  for (const day of details) {
    if (day?.from_time && !slotTaken(day, day.appointments)) lines.push(clock(day.from_time))
    for (const slot of day.avail_slot || day.slots || []) {
      if (slot?.from_time && !slotTaken(slot, day.appointments)) lines.push(clock(slot.from_time))
    }
  }
  return lines
}

function nowStamp() {
  const date = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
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
                <td className={glucoseHigh(row.glucose) ? 'cell-bad' : ''}>{row.glucose ? `${row.glucose} mg/dL` : '—'}</td>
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

function VisitTable({ rows, onOpen, t }) {
  if (!rows.length) return <p className="empty">{t('No visits on this day')}</p>
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>{t('Time')}</th>
            <th>{t('Wellness Practitioner')}</th>
            <th>{t('Type')}</th>
            <th>{t('Status')}</th>
            <th>{t('Visit')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="row-click" onClick={() => onOpen(row)}>
              <td>{clock(row.appointment_time)}</td>
              <td>{show(row.practitioner_name)}</td>
              <td>{show(row.appointment_type)}{row.visit_mode === 'Video' ? ` · ${t('Video')}` : ''}</td>
              <td><span className={statusClass(row.journey_status || row.status)}>{t(row.journey_status || row.status || '—')}</span></td>
              <td>{row.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function PatientDashboard({ search, onAuthError }) {
  const { t } = useLang()
  const today = localIsoDate()
  const [section, setSection] = useState('today')
  const [locked, setLocked] = useState(false)
  const [ready, setReady] = useState(false)
  const [members, setMembers] = useState(null)
  const [patientName, setPatientName] = useState('')
  const [passport, setPassport] = useState(null)
  const [appointments, setAppointments] = useState(null)
  const [practitioners, setPractitioners] = useState([])
  const [services, setServices] = useState([])
  const [date, setDate] = useState(today)
  const [upcomingDate, setUpcomingDate] = useState(shiftDate(today, 1))
  const [visit, setVisit] = useState(null)
  const [videoOn, setVideoOn] = useState(false)
  const [labDetail, setLabDetail] = useState(null)
  const [orderDetail, setOrderDetail] = useState(null)
  const [vitalForm, setVitalForm] = useState({
    temperature: '', pulse: '', sys: '', dia: '', spo2: '', glucose: '', weight: '',
  })
  const [book, setBook] = useState({
    practitioner: '', appointment_type: 'General Consultation', appointment_date: shiftDate(today, 1), appointment_time: '', visit_mode: 'Clinic',
  })
  const [slots, setSlots] = useState(null)
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')

  const query = search.trim().toLowerCase()
  const person = passport?.patient
  const company = person?.company || 'BPS'

  useEffect(() => {
    let cancelled = false
    fetchSessionPassport()
      .then((session) => {
        if (cancelled) return
        if (session?.patient?.name) {
          setLocked(true)
          setPatientName(session.patient.name)
        } else {
          setLocked(false)
          fetchDoctorMembers('BPS').then((rows) => {
            if (cancelled) return
            setMembers(rows)
            const preferred = rows.find((row) => row.name === 'John Wellness') || rows[0]
            if (preferred) setPatientName(preferred.name)
          }).catch((err) => {
            if (err instanceof AuthError) onAuthError()
            else setError(err.message)
          })
        }
      })
      .catch((err) => {
        if (!cancelled && err instanceof AuthError) onAuthError()
        else if (!cancelled) setError(err.message)
      })
      .finally(() => { if (!cancelled) setReady(true) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!patientName) return
    let cancelled = false
    setError('')
    Promise.all([
      fetchHealthPassport(patientName),
      fetchDoctorAppointments({ patient: patientName }),
      fetchPractitionerList(company),
      fetchAppointmentTypes(),
    ]).then(([record, visits, people, types]) => {
      if (cancelled) return
      setPassport(record)
      setAppointments(visits)
      setPractitioners(people)
      setServices(types)
      setMobile(record?.patient?.mobile || '')
      setEmail(record?.patient?.email || '')
      setBook((current) => ({
        ...current,
        practitioner: current.practitioner || people[0]?.name || '',
        appointment_type: current.appointment_type || types[0]?.name || 'General Consultation',
      }))
    }).catch((err) => {
      if (cancelled) return
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientName])

  useEffect(() => {
    if (section !== 'book' || !book.practitioner || !book.appointment_date) return
    let cancelled = false
    fetchAvailableSlots(book.practitioner, book.appointment_date)
      .then((result) => { if (!cancelled) setSlots(result) })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof AuthError) onAuthError()
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, book.practitioner, book.appointment_date])

  function reload() {
    if (!patientName) return
    fetchHealthPassport(patientName).then((record) => {
      setPassport(record)
      setMobile(record?.patient?.mobile || '')
      setEmail(record?.patient?.email || '')
    }).catch(() => {})
    fetchDoctorAppointments({ patient: patientName }).then(setAppointments).catch(() => {})
  }

  async function run(action, work, success) {
    setBusy(action)
    setError('')
    setNotice('')
    try {
      const message = await work()
      setNotice(success(message))
      reload()
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const meds = (passport?.pharmacy?.length ? passport.pharmacy : passport?.prescriptions) || []
  const labs = passport?.lab_tests || []
  const visibleVisits = (appointments || []).filter((row) => matches(query, [
    row.name, row.practitioner_name, row.appointment_type, row.status, row.journey_status,
  ]))
  const todayRows = visibleVisits.filter((row) => row.appointment_date === date)
  const upcomingRows = visibleVisits.filter((row) => row.appointment_date === upcomingDate)
  const vitalAlerts = mergeVitals(passport?.vitals).filter((row) => (
    pressureHigh(row.bp) || glucoseHigh(row.glucose) || (numberIn(row.temperature) != null && numberIn(row.temperature) >= 38)
  ))

  if (visit) {
    return (
      <section className="panel">
        <div className="detail-head">
          <h2 className="panel-title detail-title">
            <span className="detail-kicker">{t('Visit')}</span>
            {person?.patient_name || patientName}
          </h2>
          <button type="button" className="btn-secondary" onClick={() => { setVideoOn(false); setVisit(null) }}>{t('Back')}</button>
        </div>
        <div className="detail-facts">
          <span><strong>{t('Visit')}:</strong> {visit.name}</span>
          <span><strong>{t('Date')}:</strong> {show(visit.appointment_date)} {clock(visit.appointment_time)}</span>
          <span><strong>{t('Type')}:</strong> {show(visit.appointment_type)}</span>
          <span><strong>{t('Visit mode')}:</strong> {visit.visit_mode === 'Video' ? t('Video consultation') : t('Clinic visit')}</span>
          <span><strong>{t('Wellness Practitioner')}:</strong> {show(visit.practitioner_name)}</span>
          <span><strong>{t('Status')}:</strong> <span className={statusClass(visit.journey_status || visit.status)}>{t(visit.journey_status || visit.status || '—')}</span></span>
        </div>
        {canJoinVideo(visit) && (
          videoOn ? (
            <VideoConsult
              room={visit.video_room}
              host={visit.video_host || MEET_DOMAIN}
              displayName={person?.patient_name || patientName}
              onClose={() => setVideoOn(false)}
              t={t}
            />
          ) : (
            <div className="doc-actions">
              <button type="button" className="btn-primary" onClick={() => setVideoOn(true)}>{t('Join video')}</button>
            </div>
          )
        )}
        <h3 className="detail-sub">{t('Vitals & Measurements')}</h3>
        <VitalsTable rows={passport?.vitals} t={t} />
        <h3 className="detail-sub">{t('History')}</h3>
        {(passport?.encounters || []).length === 0 ? <p className="empty">{t('No consultations yet')}</p> : (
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
                {passport.encounters.map((row) => (
                  <tr key={row.name}>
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
        <div className="detail-grid">
          <div>
            <h3 className="detail-sub">{t('Prescriptions')}</h3>
            {meds.length === 0 ? <p className="empty">{t('No prescriptions')}</p> : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>{t('Order')}</th><th>{t('Medication')}</th><th>{t('Status')}</th></tr></thead>
                  <tbody>
                    {meds.map((row) => (
                      <tr key={row.name}>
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
            {labs.length === 0 ? <p className="empty">{t('No lab tests')}</p> : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>{t('Order')}</th><th>{t('Template')}</th><th>{t('Status')}</th></tr></thead>
                  <tbody>
                    {labs.map((row) => (
                      <tr key={row.name} className="row-click" onClick={() => setLabDetail(row)}>
                        <td>{row.name}</td>
                        <td>{show(row.lab_test_name || row.template)}</td>
                        <td><span className={statusClass(row.status)}>{t(row.status || '—')}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        {labDetail && (
          <LabResult name={labDetail.name} summary={labDetail} onClose={() => setLabDetail(null)} onAuthError={onAuthError} />
        )}
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="patients-toolbar">
        <h2 className="panel-title patients-title">{t('My health')}</h2>
        {!locked && (
          <div className="chip-select">
            <select
              aria-label={t('Member')}
              value={patientName}
              onChange={(event) => {
                setPatientName(event.target.value)
                setPassport(null)
                setAppointments(null)
                setVisit(null)
              }}
            >
              {(members || []).map((row) => (
                <option key={row.name} value={row.name}>{row.patient_name || row.name}</option>
              ))}
            </select>
            <ChevronDown />
          </div>
        )}
        {locked && person && <p className="detail-note">{person.patient_name}</p>}
      </div>

      <div className="master-pills">
        {SECTIONS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={section === key ? 'active' : ''}
            onClick={() => {
              setSection(key)
              setError('')
              setNotice('')
            }}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {error && <p className="login-error" role="alert">{error}</p>}
      {notice && <p className="form-ok" role="status">{notice}</p>}
      {!ready || (patientName && !passport) ? <p className="empty">{t('Loading…')}</p> : !patientName ? (
        <p className="empty">{t('Choose a member to open their health record')}</p>
      ) : (
        <>
          {section === 'today' && (
            <>
              <label className="field doc-date">
                <span>{t('Date')}</span>
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </label>
              {appointments === null ? <p className="empty">{t('Loading…')}</p> : <VisitTable rows={todayRows} onOpen={setVisit} t={t} />}
            </>
          )}

          {section === 'upcoming' && (
            <>
              <label className="field doc-date">
                <span>{t('Date')}</span>
                <input type="date" value={upcomingDate} onChange={(event) => setUpcomingDate(event.target.value)} />
              </label>
              {appointments === null ? <p className="empty">{t('Loading…')}</p> : <VisitTable rows={upcomingRows} onOpen={setVisit} t={t} />}
            </>
          )}

          {section === 'vitals' && (
            <>
              <VitalsTable rows={passport?.vitals} t={t} />
              <form
                className="doc-form"
                onSubmit={(event) => {
                  event.preventDefault()
                  const filled = Object.values(vitalForm).some((value) => String(value).trim())
                  if (!filled) {
                    setError(t('At least one measurement is required'))
                    return
                  }
                  const vitals = { observed_at: nowStamp() }
                  if (vitalForm.temperature) vitals.temperature = Number(vitalForm.temperature)
                  if (vitalForm.pulse) vitals.pulse = Number(vitalForm.pulse)
                  if (vitalForm.sys) vitals.sys = Number(vitalForm.sys)
                  if (vitalForm.dia) vitals.dia = Number(vitalForm.dia)
                  if (vitalForm.spo2) vitals.spo2 = Number(vitalForm.spo2)
                  if (vitalForm.glucose) vitals.glucose = Number(vitalForm.glucose)
                  if (vitalForm.weight) vitals.weight = Number(vitalForm.weight)
                  run('vitals', () => submitMyVitals(patientName, vitals), () => t('Vitals saved'))
                }}
              >
                <h3>{t('Record vitals')}</h3>
                <div className="form-grid">
                  {[
                    ['temperature', 'Temp'],
                    ['pulse', 'Pulse'],
                    ['sys', 'Systolic'],
                    ['dia', 'Diastolic'],
                    ['spo2', 'SpO2'],
                    ['glucose', 'Glucose'],
                    ['weight', 'Weight'],
                  ].map(([key, label]) => (
                    <label key={key} className="field">
                      <span>{t(label)}</span>
                      <input
                        inputMode="decimal"
                        value={vitalForm[key]}
                        onChange={(event) => setVitalForm({ ...vitalForm, [key]: event.target.value })}
                      />
                    </label>
                  ))}
                </div>
                <button type="submit" className="btn-primary" disabled={Boolean(busy)}>
                  {busy === 'vitals' ? t('Saving…') : t('Record vitals')}
                </button>
              </form>
            </>
          )}

          {section === 'medicines' && (
            meds.length === 0 ? <p className="empty">{t('No prescriptions')}</p> : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t('Order')}</th>
                      <th>{t('Medication')}</th>
                      <th>{t('Dosage')}</th>
                      <th>{t('Quantity')}</th>
                      <th>{t('Status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meds.filter((row) => matches(query, [row.name, row.medication_name, row.pharmacy_status])).map((row) => (
                      <tr key={row.name} className="row-click" onClick={() => setOrderDetail(row)}>
                        <td>{row.name}</td>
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

          {section === 'labs' && (
            labs.length === 0 ? <p className="empty">{t('No lab tests')}</p> : (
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
                    {labs.filter((row) => matches(query, [row.name, row.template, row.lab_test_name, row.status])).map((row) => (
                      <tr key={row.name} className="row-click" onClick={() => setLabDetail(row)}>
                        <td>{row.name}</td>
                        <td>{show(row.lab_test_name || row.template)}</td>
                        <td><span className={statusClass(row.status)}>{t(row.status || '—')}</span></td>
                        <td>{show(row.result_date || row.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {section === 'book' && (
            <form
              className="doc-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!book.practitioner || !book.appointment_type || !book.appointment_date || !book.appointment_time) {
                  setError(t('Practitioner, date, time and service are required'))
                  return
                }
                const appointment_time = book.appointment_time.length === 5 ? `${book.appointment_time}:00` : book.appointment_time
                run('book', () => bookMyAppointment({
                  patient: patientName,
                  practitioner: book.practitioner,
                  appointment_type: book.appointment_type,
                  appointment_date: book.appointment_date,
                  appointment_time,
                  visit_mode: book.visit_mode,
                  company,
                }), (message) => {
                  const name = message?.appointment || message?.name || ''
                  return name ? `${t('Visit booked')} · ${name}` : t('Visit booked')
                })
              }}
            >
              <h3>{t('Book a visit')}</h3>
              <label className="field">
                <span>{t('Wellness Practitioner')}</span>
                <select value={book.practitioner} onChange={(event) => setBook({ ...book, practitioner: event.target.value })}>
                  {practitioners.map((row) => (
                    <option key={row.name} value={row.name}>{row.practitioner_name}{row.company ? ` — ${row.company}` : ''}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{t('Visit mode')}</span>
                <select value={book.visit_mode || 'Clinic'} onChange={(event) => setBook({ ...book, visit_mode: event.target.value })}>
                  <option value="Clinic">{t('Clinic visit')}</option>
                  <option value="Video">{t('Video consultation')}</option>
                </select>
              </label>
              {book.visit_mode === 'Video' && (
                <p className="detail-note">{t('The member and the practitioner join the video from this visit.')}</p>
              )}
              <label className="field">
                <span>{t('Service')}</span>
                <select value={book.appointment_type} onChange={(event) => setBook({ ...book, appointment_type: event.target.value })}>
                  {services.map((row) => <option key={row.name} value={row.name}>{row.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>{t('Date')}</span>
                <input type="date" value={book.appointment_date} onChange={(event) => setBook({ ...book, appointment_date: event.target.value })} />
              </label>
              <label className="field">
                <span>{t('Appointment time')}</span>
                <input type="time" value={book.appointment_time} onChange={(event) => setBook({ ...book, appointment_time: event.target.value })} />
              </label>
              {slots?.error && <p className="detail-note">{slots.error}</p>}
              {slotLines(slots?.slots).length > 0 && (
                <div className="doc-actions">
                  {slotLines(slots.slots).map((line) => (
                    <button key={line} type="button" className="btn-secondary" onClick={() => setBook({ ...book, appointment_time: line })}>{line}</button>
                  ))}
                </div>
              )}
              <button type="submit" className="btn-primary" disabled={Boolean(busy)}>
                {busy === 'book' ? t('Saving…') : t('Book a visit')}
              </button>
            </form>
          )}

          {section === 'trends' && (
            <>
              <div className="detail-facts">
                <span><strong>{t('Member')}:</strong> {person?.patient_name || patientName}</span>
                <span><strong>{t('Vitals')}:</strong> {(passport?.vitals || []).length}</span>
                <span><strong>{t('Consultations')}:</strong> {(passport?.encounters || []).length}</span>
                <span><strong>{t('Prescriptions')}:</strong> {meds.length}</span>
                <span><strong>{t('Lab tests')}:</strong> {labs.length}</span>
              </div>
              <h3 className="detail-sub">{t('Vitals & Measurements')}</h3>
              <VitalsTable rows={passport?.vitals} t={t} />
            </>
          )}

          {section === 'alerts' && (
            vitalAlerts.length === 0
              ? <p className="empty">{t('No readings outside the usual range')}</p>
              : <VitalsTable rows={vitalAlerts} t={t} />
          )}

          {section === 'profile' && person && (
            <form
              className="doc-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!mobile.trim()) {
                  setError(t('Mobile is required'))
                  return
                }
                run('profile', () => updateMyProfile({
                  patient: patientName,
                  mobile: mobile.trim(),
                  email: email.trim(),
                }), () => t('Profile saved'))
              }}
            >
              <div className="detail-facts">
                <span><strong>{t('Name')}:</strong> {show(person.patient_name)}</span>
                <span><strong>{t('Gender')}:</strong> {show(person.sex)}</span>
                <span><strong>{t('DOB')}:</strong> {show(person.dob)}</span>
                <span><strong>{t('Company')}:</strong> {show(person.company)}</span>
                <span><strong>{t('Blood group')}:</strong> {show(person.blood_group)}</span>
              </div>
              <label className="field">
                <span>{t('Mobile')}</span>
                <input value={mobile} onChange={(event) => setMobile(event.target.value)} />
              </label>
              <label className="field">
                <span>{t('Email')}</span>
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <button type="submit" className="btn-primary" disabled={Boolean(busy)}>
                {busy === 'profile' ? t('Saving…') : t('Update profile')}
              </button>
            </form>
          )}
        </>
      )}

      {labDetail && (
        <LabResult name={labDetail.name} summary={labDetail} onClose={() => setLabDetail(null)} onAuthError={onAuthError} />
      )}
      {orderDetail && (
        <div className="modal-overlay" onClick={() => setOrderDetail(null)}>
          <div className="modal-card" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <h2 className="panel-title">{t('Prescription')}</h2>
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Order')}:</strong> {orderDetail.name}</span>
              <span><strong>{t('Medication')}:</strong> {show(orderDetail.medication_name)}</span>
              <span><strong>{t('Dosage')}:</strong> {show(orderDetail.dosage)}</span>
              <span><strong>{t('Period')}:</strong> {show(orderDetail.period)}</span>
              <span><strong>{t('Quantity')}:</strong> {show(orderDetail.quantity)}</span>
              <span><strong>{t('Status')}:</strong> {t(orderDetail.pharmacy_status || '—')}</span>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={() => setOrderDetail(null)}>{t('Close')}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function LabResult({ name, summary, onClose, onAuthError }) {
  const { t } = useLang()
  const [record, setRecord] = useState(undefined)
  const [denied, setDenied] = useState(false)

  useEffect(() => {
    getLabTest(name)
      .then((doc) => setRecord(doc))
      .catch((err) => {
        if (err instanceof AuthError) onAuthError()
        else if (err instanceof PermissionError) setDenied(true)
        else setRecord(null)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])

  const items = record?.normal_test_items || []
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card doc-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <h2 className="panel-title">{t('Lab test')}</h2>
        <div className="detail-facts detail-facts-column">
          <span><strong>{t('Order')}:</strong> {name}</span>
          <span><strong>{t('Template')}:</strong> {show(summary?.lab_test_name || summary?.template)}</span>
          <span><strong>{t('Status')}:</strong> {t(record?.status || summary?.status || '—')}</span>
          <span><strong>{t('Date')}:</strong> {show(record?.result_date || summary?.result_date || summary?.date)}</span>
        </div>
        {denied && <p className="detail-note">{t('The result is not open to this login yet')}</p>}
        {items.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>{t('Result')}</th><th>{t('Value')}</th><th>{t('Normal range')}</th></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.name}>
                    <td>{show(item.lab_test_name)}</td>
                    <td>{show(item.result_value)}</td>
                    <td>{show(item.normal_range)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('Close')}</button>
        </div>
      </div>
    </div>
  )
}
