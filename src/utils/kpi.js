// KPI computation for the Health Passport dashboard.
//
// Everything here is derived from records the app already fetches, so a KPI
// never shows a number the modules can't account for. Frappe returns numeric
// fields as strings, so every value goes through Number() before use.

import { checks, isAbnormal } from './vitals.js'

const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v))
const iso = (d) => d.toISOString().slice(0, 10)

export const rate = (part, total) => (total > 0 ? (part / total) * 100 : 0)

// Appointment statuses in pipeline order; anything unexpected is appended.
const STATUS_ORDER = ['Scheduled', 'Open', 'Checked In', 'Closed', 'Completed', 'Cancelled', 'No Show']
// Outcomes that mean the patient actually turned up.
const ATTENDED = ['Checked In', 'Closed', 'Completed']

export const BMI_BANDS = ['Underweight', 'Normal', 'Overweight', 'Obese']
export const AGE_BANDS = ['Under 30', '30–44', '45–59', '60+']

// Height is stored in metres, but a record entered in centimetres would
// otherwise produce a nonsense BMI — treat anything over 3 as cm.
export function bmiOf(v) {
  let h = num(v.height)
  const w = num(v.weight)
  if (!(h > 0) || !(w > 0)) return NaN
  if (h > 3) h = h / 100
  return w / (h * h)
}

function bmiBand(bmi) {
  if (bmi < 18.5) return 'Underweight'
  if (bmi < 25) return 'Normal'
  if (bmi < 30) return 'Overweight'
  return 'Obese'
}

function ageOf(dob, today) {
  if (!dob) return NaN
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return NaN
  let age = today.getFullYear() - d.getFullYear()
  const m = today.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age -= 1
  return age
}

function ageBand(age) {
  if (age < 30) return 'Under 30'
  if (age < 45) return '30–44'
  if (age < 60) return '45–59'
  return '60+'
}

function tally(rows, key) {
  const out = new Map()
  rows.forEach((r) => {
    const k = r[key] || '—'
    out.set(k, (out.get(k) || 0) + 1)
  })
  return out
}

export function computeKpis(
  { patients = [], appointments = [], vitals = [], labs = [], procedures = [] },
  today = new Date(),
) {
  const todayIso = iso(today)
  const monthPrefix = todayIso.slice(0, 7)

  // ---- Patients -----------------------------------------------------------
  const activePatients = patients.filter((p) => p.status === 'Active').length
  const newThisMonth = patients.filter((p) =>
    String(p.creation || '').startsWith(monthPrefix),
  ).length

  const sexTally = tally(patients, 'sex')
  const ages = patients.map((p) => ageOf(p.dob, today)).filter((a) => !Number.isNaN(a))
  const ageTally = new Map(AGE_BANDS.map((b) => [b, 0]))
  ages.forEach((a) => ageTally.set(ageBand(a), ageTally.get(ageBand(a)) + 1))
  const avgAge = ages.length ? ages.reduce((s, a) => s + a, 0) / ages.length : NaN

  // ---- Appointments -------------------------------------------------------
  const statusTally = tally(appointments, 'status')
  const byStatus = [...statusTally.entries()].sort((a, b) => {
    const ia = STATUS_ORDER.indexOf(a[0])
    const ib = STATUS_ORDER.indexOf(b[0])
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })

  const noShow = statusTally.get('No Show') || 0
  const attended = ATTENDED.reduce((s, k) => s + (statusTally.get(k) || 0), 0)
  const upcoming = appointments.filter(
    (a) => a.appointment_date >= todayIso && !['No Show', 'Cancelled', 'Closed'].includes(a.status),
  ).length

  const practitionerLoad = [...tally(
    appointments.filter((a) => a.practitioner_name),
    'practitioner_name',
  ).entries()].sort((a, b) => b[1] - a[1])

  // Daily volume across a two-week window centred on today, zeros included so
  // the time axis stays honest about days with no clinic.
  const dailyVolume = []
  for (let offset = -7; offset <= 6; offset += 1) {
    const d = new Date(today)
    d.setDate(d.getDate() + offset)
    const key = iso(d)
    dailyVolume.push({
      date: key,
      day: d.getDate(),
      month: d.getMonth() + 1,
      isToday: key === todayIso,
      value: appointments.filter((a) => a.appointment_date === key).length,
    })
  }

  // ---- Vital signs --------------------------------------------------------
  const abnormal = vitals.filter(isAbnormal).length
  const byMeasure = [
    { key: 'High blood pressure', value: vitals.filter(checks.bp).length },
    { key: 'Abnormal pulse', value: vitals.filter(checks.pulse).length },
    { key: 'Abnormal respiratory rate', value: vitals.filter(checks.respiratory_rate).length },
    { key: 'Abnormal glucose', value: vitals.filter(checks.glucose).length },
    { key: 'Fever', value: vitals.filter(checks.temperature).length },
  ].sort((a, b) => b.value - a.value)

  const hypertensive = vitals.filter(checks.bp).length
  // Fall back to the name when a caller selected fields without `patient`.
  const covered = new Set(vitals.map((v) => v.patient || v.patient_name).filter(Boolean)).size

  // ---- BMI ----------------------------------------------------------------
  const bmis = vitals.map(bmiOf).filter((b) => !Number.isNaN(b) && b > 0 && b < 100)
  const bmiTally = new Map(BMI_BANDS.map((b) => [b, 0]))
  bmis.forEach((b) => bmiTally.set(bmiBand(b), bmiTally.get(bmiBand(b)) + 1))
  const avgBmi = bmis.length ? bmis.reduce((s, b) => s + b, 0) / bmis.length : NaN
  const raisedBmi = bmis.filter((b) => b >= 25).length

  // ---- Follow-up pipeline -------------------------------------------------
  const openLabs = labs.filter((l) => ['Draft', 'Open', 'Requested'].includes(l.status)).length
  const openProcedures = procedures.filter((p) => ['Draft', 'Pending', 'In Progress'].includes(p.status)).length

  return {
    patients: {
      total: patients.length,
      active: activePatients,
      newThisMonth,
      bySex: [...sexTally.entries()].sort((a, b) => b[1] - a[1]),
      byAge: [...ageTally.entries()],
      avgAge,
    },
    appointments: {
      total: appointments.length,
      byStatus,
      noShow,
      noShowRate: rate(noShow, appointments.length),
      attended,
      attendedRate: rate(attended, appointments.length),
      upcoming,
      practitionerLoad,
      dailyVolume,
    },
    vitals: {
      total: vitals.length,
      abnormal,
      abnormalRate: rate(abnormal, vitals.length),
      byMeasure,
      hypertensive,
      hypertensiveRate: rate(hypertensive, vitals.length),
      covered,
    },
    bmi: {
      measured: bmis.length,
      bands: [...bmiTally.entries()],
      avg: avgBmi,
      raised: raisedBmi,
      raisedRate: rate(raisedBmi, bmis.length),
    },
    followUps: {
      labs: openLabs,
      procedures: openProcedures,
      total: openLabs + openProcedures,
    },
  }
}

// Maps a rate onto a status token. `bands` are the warning/critical cut-offs.
export function toneFor(value, { warning, critical }) {
  if (value >= critical) return 'critical'
  if (value >= warning) return 'warning'
  return 'good'
}
