// Thin client for the Frappe / Marley Health REST API.
//
// Frappe exposes every doctype at /api/resource/<DocType> and whitelisted
// methods at /api/method/<path>. In dev the Vite proxy forwards /api to
// VITE_FRAPPE_URL, so requests are same-origin and session cookies work.
// In a production build there is no proxy, so requests go directly to
// VITE_FRAPPE_URL with credentials included; the Frappe site must allow
// CORS from the app's origin (site_config.json: allow_cors / cors_headers).
// Auth: token header if VITE_FRAPPE_API_KEY/SECRET are set, otherwise a
// session login with VITE_FRAPPE_USER/PASSWORD. When no server is configured
// (or a call fails) callers fall back to the bundled demo data.

import { mockDb } from './mockData'

const API_KEY = import.meta.env.VITE_FRAPPE_API_KEY
const API_SECRET = import.meta.env.VITE_FRAPPE_API_SECRET
export const HAS_SERVER = Boolean(import.meta.env.VITE_FRAPPE_URL)

const USE_TOKEN = Boolean(API_KEY && API_SECRET)

// Always call same-origin /api. Vite (dev) and nginx (prod) proxy to Frappe.
// Cross-origin POSTs to VITE_FRAPPE_URL fail CSRF ("Invalid Request").
const BASE_URL = ''

function apiUrl(path) {
  return `${BASE_URL}${path}`
}

// Thrown when the server rejects the session/token; the app reacts by
// showing the login page again.
export class AuthError extends Error {}

// Logged-in user has no role permission for this document. Not a logout:
// patients hit this on desk doctypes such as Inpatient Record.
export class PermissionError extends Error {}

function isGuestDenial(json) {
  if (!json) return true
  const raw = `${json.exception || ''}\n${json._server_messages || ''}\n${typeof json.message === 'string' ? json.message : ''}`
  if (/<strong>Guest<\/strong>/.test(raw)) return true
  return /session expired|not logged in|login to access/i.test(raw)
}

async function assertSession(res) {
  if (res.status === 401) throw new AuthError('HTTP 401')
  if (res.status !== 403) return
  let json = null
  try {
    json = await res.clone().json()
  } catch { /* non-JSON 403 */ }
  if (isGuestDenial(json)) throw new AuthError('HTTP 403')
  throw new PermissionError(frappeErrorMessage(json, 'HTTP 403'))
}

function csrfToken() {
  try {
    const m = document.cookie.match(/(?:^|; )csrf_token=([^;]*)/)
    return m ? decodeURIComponent(m[1]) : ''
  } catch {
    return ''
  }
}

function headers() {
  const h = { 'Content-Type': 'application/json' }
  if (USE_TOKEN) h.Authorization = `token ${API_KEY}:${API_SECRET}`
  const csrf = csrfToken()
  if (csrf) h['X-Frappe-CSRF-Token'] = csrf
  return h
}

export async function login(usr, pwd) {
  const res = await fetch(apiUrl('/api/method/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ usr, pwd }),
  })
  if (!res.ok) {
    if (res.status === 401) throw new Error('Invalid username or password')
    let msg = `Login failed (HTTP ${res.status})`
    try {
      const j = await res.json()
      if (j.message) msg = j.message
    } catch { /* non-JSON error body */ }
    throw new Error(msg)
  }
  const j = await res.json()
  return j.full_name || usr
}

export async function logout() {
  try {
    await fetch(apiUrl('/api/method/logout'), {
      headers: headers(),
      credentials: 'include',
    })
  } catch { /* ignore network errors on logout */ }
}

// Returns the logged-in user (via cookie session or API token), or null.
export async function getSessionUser() {
  try {
    const res = await fetch(apiUrl('/api/method/frappe.auth.get_logged_user'), {
      headers: headers(),
      credentials: 'include',
    })
    if (!res.ok) return null
    const j = await res.json()
    return j.message && j.message !== 'Guest' ? j.message : null
  } catch {
    return null
  }
}

async function apiFetch(path) {
  const res = await fetch(apiUrl(path), { headers: headers(), credentials: 'include' })
  await assertSession(res)
  return res
}

// Pulls a readable message out of a Frappe error response
// (exception string like "frappe.exceptions.ValidationError: <message>").
function frappeErrorMessage(json, fallback) {
  if (json?._error_message) return String(json._error_message)
  if (json?._server_messages) {
    try {
      const msgs = JSON.parse(json._server_messages)
      const first = typeof msgs[0] === 'string' ? JSON.parse(msgs[0]) : msgs[0]
      if (first?.message) return String(first.message).replace(/<[^>]+>/g, '')
    } catch { /* ignore malformed server messages */ }
  }
  if (json?.exception) {
    const parts = String(json.exception).split(': ')
    return parts.length > 1 ? parts.slice(1).join(': ') : json.exception
  }
  if (typeof json?.message === 'string') return json.message
  return fallback
}

async function ensureCsrf() {
  if (USE_TOKEN || csrfToken()) return
  try {
    await fetch(apiUrl('/api/method/frappe.auth.get_logged_user'), {
      credentials: 'include',
    })
  } catch { /* cookie may still be missing */ }
}

async function sendResource(method, doctype, name, body) {
  if (method !== 'GET') await ensureCsrf()
  const path = name
    ? `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`
    : `/api/resource/${encodeURIComponent(doctype)}`
  const res = await fetch(apiUrl(path), {
    method,
    headers: headers(),
    credentials: 'include',
    body: method === 'DELETE' || body === undefined ? undefined : JSON.stringify(body),
  })
  await assertSession(res)
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(frappeErrorMessage(json, `${doctype}: HTTP ${res.status}`))
  }
  return json?.data
}

async function postMethod(method, body) {
  await ensureCsrf()
  const res = await fetch(apiUrl(`/api/method/${method}`), {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body ?? {}),
  })
  await assertSession(res)
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(frappeErrorMessage(json, `HTTP ${res.status}`))
  }
  return json?.message ?? json?.data ?? null
}

async function getResource(doctype, params = {}) {
  const search = new URLSearchParams()
  search.set('limit_page_length', params.limit ?? '0')
  if (params.fields) search.set('fields', JSON.stringify(params.fields))
  if (params.filters) search.set('filters', JSON.stringify(params.filters))
  if (params.orderBy) search.set('order_by', params.orderBy)

  const res = await apiFetch(
    `/api/resource/${encodeURIComponent(doctype)}?${search}`,
  )
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(frappeErrorMessage(json, `${doctype}: HTTP ${res.status}`))
  }
  return json?.data
}

async function countResource(doctype, filters) {
  try {
    const rows = await getResource(doctype, { fields: ['name'], filters })
    return rows.length
  } catch (err) {
    if (err instanceof AuthError) throw err
    // One blocked doctype must not fail the whole dashboard (and must not
    // look like a logged-out session).
    if (err instanceof PermissionError) return 0
    throw err
  }
}

const today = () => new Date().toISOString().slice(0, 10)

// ---- Patients --------------------------------------------------------------

const PATIENT_FIELDS = [
  'name',
  'patient_name',
  'first_name',
  'last_name',
  'sex',
  'dob',
  'mobile',
  'email',
  'blood_group',
  'status',
  'creation',
]

export async function fetchPatients() {
  if (!HAS_SERVER) return [...mockDb.patients]
  try {
    return await getResource('Patient', {
      fields: PATIENT_FIELDS,
      orderBy: 'modified desc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe patients unavailable, using demo data:', err)
    return [...mockDb.patients]
  }
}

export async function createPatient(data) {
  if (!HAS_SERVER) {
    const patient = {
      ...data,
      name: `PAT-${String(mockDb.patients.length + 1).padStart(4, '0')}`,
      patient_name: [data.first_name, data.last_name].filter(Boolean).join(' '),
    }
    mockDb.patients.unshift(patient)
    return patient
  }
  return sendResource('POST', 'Patient', null, {
    // Patient creation auto-creates a Customer; the site's default Customer
    // Group is a group node, which Frappe rejects — pin a leaf group.
    customer_group: 'Individual',
    invite_user: 0,
    ...data,
  })
}

export async function updatePatient(name, data) {
  if (!HAS_SERVER) {
    const i = mockDb.patients.findIndex((p) => p.name === name)
    if (i !== -1) {
      mockDb.patients[i] = {
        ...mockDb.patients[i],
        ...data,
        patient_name: [data.first_name, data.last_name].filter(Boolean).join(' '),
      }
      return mockDb.patients[i]
    }
    return null
  }
  return sendResource('PUT', 'Patient', name, data)
}

// ---- Vital Signs module ----------------------------------------------------

const VITALS_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'signs_date',
  'signs_time',
  'temperature',
  'pulse',
  'respiratory_rate',
  'bp_systolic',
  'bp_diastolic',
  // Frappe Customize Form prefixes custom fields (this site: custom_glucose).
  'custom_glucose',
  'height',
  'weight',
]

const GLUCOSE_FIELDS = ['custom_glucose', 'glucose']
let resolvedGlucoseField

function normalizeVital(row) {
  if (!row || typeof row !== 'object') return row
  const glucose = row.glucose ?? row.custom_glucose
  return glucose == null ? row : { ...row, glucose }
}

function normalizeVitals(rows) {
  return Array.isArray(rows) ? rows.map(normalizeVital) : rows
}

function withGlucoseField(fields, name) {
  if (!fields) return fields
  const without = fields.filter((f) => f !== 'glucose' && f !== 'custom_glucose')
  return name ? [...without, name] : without
}

async function getVitalSigns(params) {
  const names = resolvedGlucoseField
    ? [resolvedGlucoseField]
    : [...GLUCOSE_FIELDS, null]
  let lastErr
  for (const name of names) {
    try {
      const rows = await getResource('Vital Signs', {
        ...params,
        fields: withGlucoseField(params.fields, name),
      })
      if (name) resolvedGlucoseField = name
      return normalizeVitals(rows)
    } catch (err) {
      if (err instanceof AuthError) throw err
      lastErr = err
    }
  }
  throw lastErr
}

export async function fetchVitalsList() {
  if (!HAS_SERVER) return [...mockDb.vitals]
  try {
    return await getVitalSigns({
      fields: VITALS_FIELDS,
      orderBy: 'signs_date desc, signs_time desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe vitals unavailable, using demo data:', err)
    return [...mockDb.vitals]
  }
}

// Stock Vital Signs measures (temp/pulse/RR/BP) are Data fields; height/weight
// are Float. Sending JSON numbers in the create body for a custom glucose
// column makes this site's REST insert return "Invalid Request".
const DATA_VITALS = ['temperature', 'pulse', 'respiratory_rate', 'bp_systolic', 'bp_diastolic']
const FLOAT_VITALS = ['height', 'weight']

function coreVitalPayload(data) {
  const out = {
    patient: data.patient,
    signs_date: data.signs_date,
    signs_time: data.signs_time,
    naming_series: 'HLC-VTS-.YYYY.-',
  }
  if (out.signs_time && String(out.signs_time).length === 5) {
    out.signs_time = `${out.signs_time}:00`
  }
  for (const k of DATA_VITALS) {
    if (data[k] != null && data[k] !== '') out[k] = String(data[k])
  }
  for (const k of FLOAT_VITALS) {
    if (data[k] != null && data[k] !== '') out[k] = Number(data[k])
  }
  return out
}

export async function createVitalSigns(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const record = {
      ...data,
      name: `VS-${String(mockDb.vitals.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
    }
    mockDb.vitals.unshift(record)
    return record
  }
  const value = data.glucose ?? data.custom_glucose
  const saved = await sendResource('POST', 'Vital Signs', null, coreVitalPayload(data))
  if (value == null || value === '') return normalizeVital(saved)

  const names = resolvedGlucoseField ? [resolvedGlucoseField] : GLUCOSE_FIELDS
  const values = [value, String(value)]
  for (const name of names) {
    for (const val of values) {
      try {
        const updated = await sendResource('PUT', 'Vital Signs', saved.name, {
          [name]: val,
        })
        resolvedGlucoseField = name
        return normalizeVital(updated)
      } catch (err) {
        if (err instanceof AuthError) throw err
      }
    }
  }
  return normalizeVital({ ...saved, glucose: value })
}

// ---- Inpatient module ------------------------------------------------------

export async function fetchInpatients() {
  if (!HAS_SERVER) return [...mockDb.inpatients]
  try {
    return await getResource('Inpatient Record', {
      fields: [
        'name',
        'patient',
        'patient_name',
        'status',
        'scheduled_date',
        'admitted_datetime',
        'company',
      ],
      orderBy: 'modified desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe inpatients unavailable, using demo data:', err)
    return [...mockDb.inpatients]
  }
}

export async function getInpatient(name) {
  if (!HAS_SERVER) {
    return mockDb.inpatients.find((r) => r.name === name) ?? null
  }
  const res = await apiFetch(
    `/api/resource/${encodeURIComponent('Inpatient Record')}/${encodeURIComponent(name)}`,
  )
  if (!res.ok) throw new Error(`Inpatient Record: HTTP ${res.status}`)
  const json = await res.json()
  return json.data
}

// ---- Appointments module ---------------------------------------------------
// Server rules learned by probing: create requires patient, appointment_type,
// appointment_for ("Practitioner") and a practitioner ID; status defaults to
// "Scheduled"; creating an appointment also auto-creates a calendar Event.

const APPOINTMENT_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'practitioner',
  'practitioner_name',
  'appointment_type',
  'department',
  'appointment_date',
  'appointment_time',
  'duration',
  'status',
  'visit_mode',
]

export async function fetchAppointmentsList() {
  if (!HAS_SERVER) return [...mockDb.appointments]
  try {
    return await getResource('Patient Appointment', {
      fields: APPOINTMENT_FIELDS,
      orderBy: 'appointment_date desc, appointment_time desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe appointments unavailable, using demo data:', err)
    return [...mockDb.appointments]
  }
}

export async function getAppointment(name) {
  if (!HAS_SERVER) {
    return mockDb.appointments.find((a) => a.name === name) ?? null
  }
  const res = await apiFetch(
    `/api/resource/${encodeURIComponent('Patient Appointment')}/${encodeURIComponent(name)}`,
  )
  if (!res.ok) throw new Error(`Patient Appointment: HTTP ${res.status}`)
  const json = await res.json()
  return json.data
}

export async function createAppointment(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const practitioner = mockDb.masters.practitioners.find(
      (p) => p.name === data.practitioner,
    )
    const record = {
      status: 'Scheduled',
      ...data,
      name: `APT-${String(mockDb.appointments.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
      practitioner_name: practitioner?.practitioner_name ?? '',
      department: practitioner?.department ?? '',
    }
    mockDb.appointments.unshift(record)
    return record
  }
  return sendResource('POST', 'Patient Appointment', null, {
    appointment_for: 'Practitioner',
    ...data,
  })
}

export async function updateAppointment(name, data) {
  if (!HAS_SERVER) {
    const i = mockDb.appointments.findIndex((a) => a.name === name)
    if (i !== -1) {
      mockDb.appointments[i] = { ...mockDb.appointments[i], ...data }
      return mockDb.appointments[i]
    }
    return null
  }
  return sendResource('PUT', 'Patient Appointment', name, data)
}

// ---- Clinical Procedures module --------------------------------------------

const PROCEDURE_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'procedure_template',
  'practitioner_name',
  'status',
  'start_date',
]

export async function fetchProcedures() {
  if (!HAS_SERVER) return [...mockDb.procedures]
  try {
    return await getResource('Clinical Procedure', {
      fields: PROCEDURE_FIELDS,
      orderBy: 'start_date desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe procedures unavailable, using demo data:', err)
    return [...mockDb.procedures]
  }
}

export async function getProcedure(name) {
  if (!HAS_SERVER) {
    return mockDb.procedures.find((p) => p.name === name) ?? null
  }
  const res = await apiFetch(
    `/api/resource/${encodeURIComponent('Clinical Procedure')}/${encodeURIComponent(name)}`,
  )
  if (!res.ok) throw new Error(`Clinical Procedure: HTTP ${res.status}`)
  const json = await res.json()
  return json.data
}

export async function procedureAction(name, method, args) {
  if (!HAS_SERVER) {
    const row = mockDb.procedures.find((p) => p.name === name)
    if (row && method === 'start_procedure') row.status = 'In Progress'
    if (row && method === 'complete_procedure') row.status = 'Completed'
    return row
  }
  return postMethod('run_doc_method', {
    dt: 'Clinical Procedure',
    dn: name,
    method,
    ...(args ? { args } : {}),
  })
}

export async function getProcedureConsumables(procedureTemplate) {
  if (!HAS_SERVER) return []
  const message = await postMethod(
    'healthcare.healthcare.doctype.clinical_procedure.clinical_procedure.get_procedure_consumables',
    { procedure_template: procedureTemplate },
  )
  return Array.isArray(message) ? message : []
}

export async function createProcedure(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const practitioner = mockDb.masters.practitioners.find(
      (p) => p.name === data.practitioner,
    )
    const record = {
      status: 'Draft',
      ...data,
      name: `CPR-${String(mockDb.procedures.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
      practitioner_name: practitioner?.practitioner_name ?? '',
    }
    mockDb.procedures.unshift(record)
    return record
  }
  return sendResource('POST', 'Clinical Procedure', null, data)
}

export async function fetchProcedureTemplates() {
  if (!HAS_SERVER) return [...mockDb.procedureTemplates]
  try {
    return await getResource('Clinical Procedure Template', {
      fields: ['name', 'template', 'medical_department'],
      orderBy: 'template asc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe procedure templates unavailable, using demo data:', err)
    return [...mockDb.procedureTemplates]
  }
}

// ---- Lab Test & Sample Collection (Postman section 4) ----------------------
// Sample Collection datetime field is `collected_time` (the collection lists
// `collected_on`, which is not on the doctype). Sample is a Link to
// Lab Test Sample, not a free-text type.

const LAB_TEST_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'template',
  'lab_test_name',
  'status',
  'date',
  'result_date',
  'practitioner_name',
  'sample',
]

const SAMPLE_COLLECTION_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'sample',
  'status',
  'collected_time',
  'collected_by',
]

async function getDoc(doctype, name) {
  const res = await apiFetch(
    `/api/resource/${encodeURIComponent(doctype)}/${encodeURIComponent(name)}`,
  )
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(frappeErrorMessage(json, `${doctype}: HTTP ${res.status}`))
  }
  return json?.data
}

export async function fetchLabTestsList() {
  if (!HAS_SERVER) return [...mockDb.labs]
  try {
    return await getResource('Lab Test', {
      fields: LAB_TEST_FIELDS,
      orderBy: 'creation desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe lab tests unavailable, using demo data:', err)
    return [...mockDb.labs]
  }
}

export async function getLabTest(name) {
  if (!HAS_SERVER) {
    return mockDb.labs.find((l) => l.name === name) ?? null
  }
  return getDoc('Lab Test', name)
}

export async function createLabTest(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const tpl = mockDb.masters.labTemplates.find((t) => t.name === data.template)
    const donor = mockDb.labs.find((l) => l.template === data.template && l.normal_test_items?.length)
    const record = {
      status: 'Draft',
      ...data,
      name: `LAB-${String(mockDb.labs.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
      template: tpl?.name ?? data.template,
      lab_test_name: tpl?.lab_test_name ?? data.template,
      result_date: null,
      practitioner_name: '',
      normal_test_items: (donor?.normal_test_items || []).map((row, i) => ({
        name: `ntr-new-${mockDb.labs.length}-${i}`,
        lab_test_name: row.lab_test_name,
        result_value: '',
        lab_test_uom: row.lab_test_uom,
      })),
    }
    mockDb.labs.unshift(record)
    return record
  }
  return sendResource('POST', 'Lab Test', null, {
    naming_series: 'HLC-LAB-.YYYY.-',
    ...data,
  })
}

export async function updateLabTest(name, data) {
  if (!HAS_SERVER) {
    const i = mockDb.labs.findIndex((l) => l.name === name)
    if (i !== -1) {
      mockDb.labs[i] = { ...mockDb.labs[i], ...data }
      return mockDb.labs[i]
    }
    return null
  }
  return sendResource('PUT', 'Lab Test', name, data)
}

export async function fetchLabTestTemplates() {
  if (!HAS_SERVER) return [...mockDb.masters.labTemplates]
  try {
    return await getResource('Lab Test Template', {
      fields: ['name', 'lab_test_name', 'lab_test_code', 'lab_test_group'],
      orderBy: 'lab_test_name asc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe lab test templates unavailable, using demo data:', err)
    return [...mockDb.masters.labTemplates]
  }
}

export async function fetchLabTestSamples() {
  if (!HAS_SERVER) return [...mockDb.labTestSamples]
  try {
    return await getResource('Lab Test Sample', {
      fields: ['name', 'sample', 'sample_uom'],
      orderBy: 'sample asc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe lab test samples unavailable, using demo data:', err)
    return [...mockDb.labTestSamples]
  }
}

export async function fetchSampleCollections() {
  if (!HAS_SERVER) return [...mockDb.sampleCollections]
  try {
    return await getResource('Sample Collection', {
      fields: SAMPLE_COLLECTION_FIELDS,
      orderBy: 'creation desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe sample collections unavailable, using demo data:', err)
    return [...mockDb.sampleCollections]
  }
}

export async function getSampleCollection(name) {
  if (!HAS_SERVER) {
    return mockDb.sampleCollections.find((s) => s.name === name) ?? null
  }
  return getDoc('Sample Collection', name)
}

export async function createSampleCollection(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const sample = mockDb.labTestSamples.find((s) => s.name === data.sample)
    const record = {
      status: 'Pending',
      ...data,
      name: `SC-${String(mockDb.sampleCollections.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
      sample: sample?.sample ?? data.sample,
    }
    mockDb.sampleCollections.unshift(record)
    return record
  }
  return sendResource('POST', 'Sample Collection', null, {
    naming_series: 'HLC-SC-.YYYY.-',
    ...data,
  })
}

// ---- Medication Class & Medication (Postman Masters) -----------------------
// Collection: POST /api/resource/Medication Class { medication_class }
//             POST /api/resource/Medication { generic_name, medication_class, strength, strength_uom }
// This Frappe Health Medication doctype also requires dosage_form.

const MEDICATION_CLASS_FIELDS = [
  'name',
  'medication_class',
]

const MEDICATION_FIELDS = [
  'name',
  'generic_name',
  'medication_class',
  'strength',
  'strength_uom',
  'dosage_form',
  'disabled',
  'abbr',
  'national_drug_code',
  'custom_image',
]

export async function fetchMedicationClasses() {
  if (!HAS_SERVER) return [...mockDb.medicationClasses]
  try {
    return await getResource('Medication Class', {
      fields: MEDICATION_CLASS_FIELDS,
      orderBy: 'medication_class asc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe medication classes unavailable, using demo data:', err)
    return [...mockDb.medicationClasses]
  }
}

export async function createMedicationClass(data) {
  const medication_class = String(data.medication_class || '').trim()
  if (!HAS_SERVER) {
    const record = {
      name: medication_class,
      medication_class,
      parent_medication_class: data.parent_medication_class || '',
      is_group: data.is_group ? 1 : 0,
    }
    mockDb.medicationClasses.unshift(record)
    return record
  }
  return sendResource('POST', 'Medication Class', null, { medication_class })
}

async function renameDoc(doctype, oldName, newName) {
  if (oldName === newName) return newName
  await ensureCsrf()
  const res = await fetch(apiUrl('/api/method/frappe.rename_doc'), {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({
      doctype,
      old: oldName,
      new: newName,
      merge: 0,
    }),
  })
  await assertSession(res)
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(frappeErrorMessage(json, `${doctype}: HTTP ${res.status}`))
  }
  return json?.message || newName
}

export async function updateMedicationClass(name, data) {
  const medication_class = String(data.medication_class || '').trim()
  if (!HAS_SERVER) {
    const i = mockDb.medicationClasses.findIndex((c) => c.name === name)
    if (i === -1) return null
    const prev = mockDb.medicationClasses[i].name
    mockDb.medicationClasses[i] = {
      ...mockDb.medicationClasses[i],
      name: medication_class,
      medication_class,
    }
    if (prev !== medication_class) {
      for (const m of mockDb.medications) {
        if (m.medication_class === prev) m.medication_class = medication_class
      }
    }
    return mockDb.medicationClasses[i]
  }
  if (medication_class && medication_class !== name) {
    await renameDoc('Medication Class', name, medication_class)
    return { name: medication_class, medication_class }
  }
  return sendResource('PUT', 'Medication Class', name, { medication_class })
}

export async function deleteMedicationClass(name) {
  if (!HAS_SERVER) {
    const linked = mockDb.medications.some((m) => m.medication_class === name)
    if (linked) {
      throw new Error('Cannot delete this class because medications still use it.')
    }
    mockDb.medicationClasses = mockDb.medicationClasses.filter((c) => c.name !== name)
    return
  }
  await sendResource('DELETE', 'Medication Class', name)
}

export async function fetchMedications() {
  if (!HAS_SERVER) return [...mockDb.medications]
  try {
    return await getResource('Medication', {
      fields: MEDICATION_FIELDS,
      orderBy: 'generic_name asc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe medications unavailable, using demo data:', err)
    return [...mockDb.medications]
  }
}

export async function getMedication(name) {
  if (!HAS_SERVER) {
    return mockDb.medications.find((m) => m.name === name) ?? null
  }
  try {
    return await getDoc('Medication', name)
  } catch (err) {
    if (err instanceof AuthError) throw err
    return mockDb.medications.find((m) => m.name === name) ?? null
  }
}

export async function uploadFile(file) {
  await ensureCsrf()
  const fd = new FormData()
  fd.append('file', file, file.name || 'image.jpg')
  fd.append('is_private', '0')
  fd.append('folder', 'Home')
  const h = {}
  if (USE_TOKEN) h.Authorization = `token ${API_KEY}:${API_SECRET}`
  const csrf = csrfToken()
  if (csrf) h['X-Frappe-CSRF-Token'] = csrf
  const res = await fetch(apiUrl('/api/method/upload_file'), {
    method: 'POST',
    headers: h,
    credentials: 'include',
    body: fd,
  })
  await assertSession(res)
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new Error(frappeErrorMessage(json, `Upload: HTTP ${res.status}`))
  }
  const msg = json?.message
  return typeof msg === 'string' ? msg : msg?.file_url
}

export async function createMedication(data) {
  const payload = {
    generic_name: String(data.generic_name || '').trim(),
    medication_class: data.medication_class,
    strength: Number(data.strength),
    strength_uom: data.strength_uom || 'mg',
  }
  if (data.dosage_form) payload.dosage_form = data.dosage_form
  if (data.abbr) payload.abbr = data.abbr
  if (data.custom_image) payload.custom_image = data.custom_image
  if (!HAS_SERVER) {
    const record = {
      disabled: 0,
      dosage_form: payload.dosage_form || 'Tablet',
      ...payload,
      name: `${payload.dosage_form || 'Tablet'} ${payload.generic_name} ${payload.strength}${payload.strength_uom}`,
    }
    mockDb.medications.unshift(record)
    return record
  }
  return sendResource('POST', 'Medication', null, payload)
}

export async function updateMedication(name, data) {
  const payload = {}
  if (data.generic_name != null) payload.generic_name = String(data.generic_name).trim()
  if (data.medication_class) payload.medication_class = data.medication_class
  if (data.strength != null && data.strength !== '') payload.strength = Number(data.strength)
  if (data.strength_uom) payload.strength_uom = data.strength_uom
  if (data.dosage_form != null) payload.dosage_form = data.dosage_form
  if (data.abbr != null) payload.abbr = data.abbr
  if (data.custom_image) payload.custom_image = data.custom_image
  if (!HAS_SERVER) {
    const i = mockDb.medications.findIndex((m) => m.name === name)
    if (i === -1) return null
    const next = { ...mockDb.medications[i], ...payload }
    if (payload.generic_name) next.name = payload.generic_name
    mockDb.medications[i] = next
    return next
  }
  let current = name
  if (payload.generic_name && payload.generic_name !== name) {
    current = await renameDoc('Medication', name, payload.generic_name)
    delete payload.generic_name
  }
  if (Object.keys(payload).length === 0) {
    return getMedication(current)
  }
  return sendResource('PUT', 'Medication', current, payload)
}

export async function deleteMedication(name) {
  if (!HAS_SERVER) {
    mockDb.medications = mockDb.medications.filter((m) => m.name !== name)
    return
  }
  await sendResource('DELETE', 'Medication', name)
}

export async function fetchDosageForms() {
  if (!HAS_SERVER) return [...mockDb.dosageForms]
  try {
    return await getResource('Dosage Form', {
      fields: ['name', 'dosage_form'],
      orderBy: 'name asc',
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe dosage forms unavailable, using demo data:', err)
    return [...mockDb.dosageForms]
  }
}

// ---- Masters module --------------------------------------------------------
// Read-only reference data (collection section 7). Note: the Postman
// collection lists "mobile" on Healthcare Practitioner, but this server's
// field is "mobile_phone"; Service Unit's display name is
// "healthcare_service_unit_name".

export const MASTERS = {
  practitioners: {
    label: 'Wellness Practitioners',
    doctype: 'Healthcare Practitioner',
    fields: ['name', 'practitioner_name', 'department', 'mobile_phone', 'status'],
    orderBy: 'practitioner_name asc',
    columns: [
      { key: 'name', label: 'ID' },
      { key: 'practitioner_name', label: 'Name', strong: true },
      { key: 'department', label: 'Department' },
      { key: 'mobile_phone', label: 'Mobile' },
      { key: 'status', label: 'Status', pill: true },
    ],
  },
  departments: {
    label: 'Departments',
    doctype: 'Medical Department',
    fields: ['name', 'department'],
    orderBy: 'name asc',
    columns: [{ key: 'department', label: 'Department', strong: true }],
  },
  appointmentTypes: {
    label: 'Appointment Types',
    doctype: 'Appointment Type',
    fields: ['name', 'appointment_type', 'default_duration'],
    orderBy: 'name asc',
    columns: [
      { key: 'appointment_type', label: 'Type', strong: true },
      { key: 'default_duration', label: 'Duration (min)' },
    ],
  },
  labTemplates: {
    label: 'Lab Test Templates',
    doctype: 'Lab Test Template',
    fields: ['name', 'lab_test_name', 'lab_test_code', 'lab_test_group'],
    orderBy: 'lab_test_name asc',
    columns: [
      { key: 'lab_test_name', label: 'Test', strong: true },
      { key: 'lab_test_code', label: 'Code' },
      { key: 'lab_test_group', label: 'Group' },
    ],
  },
  serviceUnits: {
    label: 'Service Units',
    doctype: 'Healthcare Service Unit',
    fields: ['name', 'healthcare_service_unit_name', 'service_unit_type', 'occupancy_status', 'is_group', 'company'],
    orderBy: 'name asc',
    columns: [
      { key: 'healthcare_service_unit_name', label: 'Unit', strong: true },
      { key: 'service_unit_type', label: 'Type' },
      { key: 'occupancy_status', label: 'Occupancy', pill: true },
      { key: 'is_group', label: 'Group', bool: true },
      { key: 'company', label: 'Company' },
    ],
  },
  medicationClasses: {
    label: 'Medication Classes',
    catalog: 'classes',
  },
  medications: {
    label: 'Medications',
    catalog: 'both',
  },
}

export async function fetchMaster(key) {
  if (key === 'medicationClasses') return fetchMedicationClasses()
  if (key === 'medications') return fetchMedications()
  const config = MASTERS[key]
  if (!HAS_SERVER) return [...(mockDb.masters[key] ?? [])]
  try {
    return await getResource(config.doctype, {
      fields: config.fields,
      orderBy: config.orderBy,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn(`Frappe ${config.doctype} unavailable, using demo data:`, err)
    return [...(mockDb.masters[key] ?? [])]
  }
}

// Vitals, appointments and lab tests belonging to one patient (detail view).
export async function fetchPatientRecords(patientId) {
  if (!HAS_SERVER) {
    const byPatient = (rows) => rows.filter((r) => r.patient === patientId)
    return {
      vitals: byPatient(mockDb.vitals),
      appointments: byPatient(mockDb.appointments),
      labs: byPatient(mockDb.labs),
    }
  }
  const filters = [['patient', '=', patientId]]
  const [vitals, appointments, labs] = await Promise.all([
    getVitalSigns({
      fields: ['name', 'signs_date', 'signs_time', 'temperature', 'pulse', 'respiratory_rate', 'bp_systolic', 'bp_diastolic', 'custom_glucose'],
      filters,
      orderBy: 'signs_date desc',
      limit: 20,
    }),
    getResource('Patient Appointment', {
      fields: ['name', 'appointment_date', 'appointment_time', 'status', 'practitioner_name', 'department'],
      filters,
      orderBy: 'appointment_date desc',
      limit: 20,
    }),
    getResource('Lab Test', {
      fields: ['name', 'template', 'lab_test_name', 'status', 'result_date', 'date'],
      filters,
      orderBy: 'modified desc',
      limit: 20,
    }),
  ])
  return { vitals, appointments, labs }
}

// ---- Service & Medication Requests ----------------------------------------
// Resource lists follow the Marley Health collection. Status changes and
// "make document" actions are the whitelisted healthcare methods for these
// doctypes. Status is a Code Value link (`draft-Request Status`,
// `active-Medication Request Status`, …).

const SERVICE_REQUEST_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'template_dt',
  'template_dn',
  'status',
  'order_date',
  'order_time',
  'practitioner',
  'company',
  'quantity',
  'docstatus',
]

const MEDICATION_REQUEST_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'medication',
  'medication_item',
  'status',
  'order_date',
  'order_time',
  'practitioner',
  'dosage',
  'dosage_form',
  'quantity',
  'company',
  'docstatus',
]

function orderTime(value) {
  if (!value) return undefined
  return String(value).length === 5 ? `${value}:00` : value
}

export async function fetchServiceRequests() {
  if (!HAS_SERVER) return [...mockDb.serviceRequests]
  try {
    return await getResource('Service Request', {
      fields: SERVICE_REQUEST_FIELDS,
      orderBy: 'modified desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe service requests unavailable:', err)
    return []
  }
}

export async function getServiceRequest(name) {
  if (!HAS_SERVER) return mockDb.serviceRequests.find((r) => r.name === name) ?? null
  return getDoc('Service Request', name)
}

export async function createServiceRequest(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const record = {
      docstatus: 0,
      quantity: 1,
      status: 'draft-Request Status',
      ...data,
      name: `HSR-${String(mockDb.serviceRequests.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
    }
    mockDb.serviceRequests.unshift(record)
    return record
  }
  return sendResource('POST', 'Service Request', null, {
    naming_series: 'HSR-',
    status: 'draft-Request Status',
    quantity: 1,
    ...data,
    order_time: orderTime(data.order_time),
  })
}

export async function setServiceRequestStatus(name, status) {
  if (!HAS_SERVER) {
    const row = mockDb.serviceRequests.find((r) => r.name === name)
    if (row) row.status = status
    return row
  }
  return postMethod(
    'healthcare.healthcare.doctype.service_request.service_request.set_service_request_status',
    { service_request: name, status },
  )
}

export async function makeFromServiceRequest(kind, name) {
  const calls = {
    'Lab Test Template': [
      'healthcare.healthcare.doctype.service_request.service_request.make_lab_test',
      { service_request: name },
    ],
    'Clinical Procedure Template': [
      'healthcare.healthcare.doctype.service_request.service_request.make_clinical_procedure',
      { service_request: name },
    ],
    'Therapy Type': [
      'healthcare.healthcare.doctype.service_request.service_request.make_therapy_session',
      { service_request: name },
    ],
    'Observation Template': [
      'healthcare.healthcare.doctype.service_request.service_request.make_observation',
      { service_request: name },
    ],
    'Appointment Type': [
      'healthcare.healthcare.doctype.service_request.service_request.make_appointment',
      { source_name: name },
    ],
  }
  const call = calls[kind]
  if (!call) throw new Error(`No make action for ${kind}`)
  if (!HAS_SERVER) return { name: `${kind.split(' ')[0].toUpperCase()}-DEMO` }
  return postMethod(call[0], call[1])
}

export async function fetchMedicationRequests() {
  if (!HAS_SERVER) return [...mockDb.medicationRequests]
  try {
    return await getResource('Medication Request', {
      fields: MEDICATION_REQUEST_FIELDS,
      orderBy: 'modified desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe medication requests unavailable:', err)
    return []
  }
}

export async function getMedicationRequest(name) {
  if (!HAS_SERVER) return mockDb.medicationRequests.find((r) => r.name === name) ?? null
  return getDoc('Medication Request', name)
}

export async function createMedicationRequest(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const record = {
      docstatus: 0,
      quantity: 1,
      status: 'draft-Medication Request Status',
      ...data,
      name: `HMR-${String(mockDb.medicationRequests.length + 1).padStart(4, '0')}`,
      patient_name: patient?.patient_name ?? data.patient,
    }
    mockDb.medicationRequests.unshift(record)
    return record
  }
  return sendResource('POST', 'Medication Request', null, {
    naming_series: 'HMR-',
    status: 'draft-Medication Request Status',
    ...data,
    order_time: orderTime(data.order_time),
    quantity: Number(data.quantity) || 1,
  })
}

export async function setMedicationRequestStatus(name, status) {
  if (!HAS_SERVER) {
    const row = mockDb.medicationRequests.find((r) => r.name === name)
    if (row) row.status = status
    return row
  }
  return postMethod(
    'healthcare.healthcare.doctype.medication_request.medication_request.set_medication_request_status',
    { medication_request: name, status },
  )
}

export async function cancelRequest(doctype, name) {
  if (!HAS_SERVER) {
    const list = doctype === 'Medication Request' ? mockDb.medicationRequests : mockDb.serviceRequests
    const row = list.find((r) => r.name === name)
    if (row) row.docstatus = 2
    return row
  }
  return postMethod(
    'healthcare.healthcare.doctype.patient_encounter.patient_encounter.cancel_request',
    { doctype, request: name },
  )
}

export async function fetchOrderPractitioners() {
  if (!HAS_SERVER) {
    return mockDb.masters.practitioners.map((p) => ({
      name: p.name,
      practitioner_name: p.practitioner_name,
      company: 'BPS WellScreen Demo Hospital',
    }))
  }
  try {
    return await getResource('Healthcare Practitioner', {
      fields: ['name', 'practitioner_name', 'company'],
      orderBy: 'practitioner_name asc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

export async function fetchOrderTemplates(doctype) {
  if (!HAS_SERVER) {
    if (doctype === 'Clinical Procedure Template') return [...mockDb.procedureTemplates]
    if (doctype === 'Lab Test Template') return [...mockDb.masters.labTemplates]
    if (doctype === 'Appointment Type') return [...mockDb.masters.appointmentTypes]
    return []
  }
  const fields = doctype === 'Lab Test Template'
    ? ['name', 'lab_test_name']
    : doctype === 'Appointment Type'
      ? ['name', 'appointment_type']
      : doctype === 'Clinical Procedure Template'
        ? ['name', 'template']
        : ['name']
  try {
    return await getResource(doctype, { fields, orderBy: 'name asc', limit: 100 })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

export async function fetchPrescriptionDosages() {
  if (!HAS_SERVER) return [{ name: '1-0-1' }, { name: '1-1-1' }, { name: 'Once Daily' }]
  try {
    return await getResource('Prescription Dosage', { fields: ['name'], orderBy: 'name asc', limit: 50 })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

export async function fetchMedicationItems() {
  if (!HAS_SERVER) {
    return mockDb.medications.map((m) => ({ name: m.generic_name, item_name: m.generic_name }))
  }
  try {
    return await getResource('Item', {
      fields: ['name', 'item_name'],
      orderBy: 'item_name asc',
      limit: 200,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

// ---- Observations & Diagnostic Report --------------------------------------

const OBSERVATION_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'observation_template',
  'observation_category',
  'status',
  'posting_date',
  'company',
]

const DIAGNOSTIC_REPORT_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'status',
  'company',
  'title',
]

export async function fetchObservationTemplates() {
  if (!HAS_SERVER) return [...mockDb.observationTemplates]
  try {
    return await getResource('Observation Template', {
      fields: ['name', 'observation', 'observation_category'],
      orderBy: 'observation asc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

export async function fetchObservations() {
  if (!HAS_SERVER) return [...mockDb.observations]
  try {
    return await getResource('Observation', {
      fields: OBSERVATION_FIELDS,
      orderBy: 'modified desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    return []
  }
}

export async function getObservation(name) {
  if (!HAS_SERVER) return mockDb.observations.find((row) => row.name === name) ?? null
  return getDoc('Observation', name)
}

export async function createObservation(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const record = {
      status: 'Registered',
      posting_date: new Date().toISOString().slice(0, 10),
      ...data,
      name: `HLC-OBS-DEMO-${mockDb.observations.length + 1}`,
      patient_name: patient?.patient_name ?? data.patient,
    }
    mockDb.observations.unshift(record)
    return record
  }
  return sendResource('POST', 'Observation', null, data)
}

export async function recordObservationResult(observation, result, note = '') {
  if (!HAS_SERVER) {
    const row = mockDb.observations.find((item) => item.name === observation)
    if (row) {
      row.result_data = result
      row.status = 'Preliminary'
      row.note = note
    }
    return row
  }
  return postMethod(
    'healthcare.healthcare.doctype.observation.observation.record_observation_result',
    { values: JSON.stringify([{ observation, result, note }]) },
  )
}

export async function addObservationNote(observation, note) {
  if (!HAS_SERVER) return { observation, note }
  return postMethod(
    'healthcare.healthcare.doctype.observation.observation.add_note',
    { observation, note },
  )
}

export async function setObservationStatus(observation, status) {
  if (!HAS_SERVER) {
    const row = mockDb.observations.find((item) => item.name === observation)
    if (row) row.status = status
    return row
  }
  return postMethod(
    'healthcare.healthcare.doctype.observation.observation.set_observation_status',
    { observation, status },
  )
}

export async function fetchDiagnosticReports() {
  if (!HAS_SERVER) return [...mockDb.diagnosticReports]
  try {
    return await getResource('Diagnostic Report', {
      fields: DIAGNOSTIC_REPORT_FIELDS,
      orderBy: 'modified desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    return []
  }
}

export async function getDiagnosticReport(name) {
  if (!HAS_SERVER) return mockDb.diagnosticReports.find((row) => row.name === name) ?? null
  return getDoc('Diagnostic Report', name)
}

export async function createDiagnosticReport(data) {
  if (!HAS_SERVER) {
    const record = {
      status: 'Open',
      ...data,
      name: `DIA-RPT-DEMO-${mockDb.diagnosticReports.length + 1}`,
    }
    mockDb.diagnosticReports.unshift(record)
    return record
  }
  return sendResource('POST', 'Diagnostic Report', null, data)
}

export async function getObservationDetails(docname) {
  if (!HAS_SERVER) return []
  const message = await postMethod(
    'healthcare.healthcare.doctype.observation.observation.get_observation_details',
    { docname },
  )
  return message || []
}

export async function approveDiagnosticReport(docname) {
  if (!HAS_SERVER) {
    const row = mockDb.diagnosticReports.find((item) => item.name === docname)
    if (row) row.status = 'Approved'
    return row
  }
  return postMethod(
    'healthcare.healthcare.doctype.diagnostic_report.diagnostic_report.set_observation_status',
    { docname },
  )
}

// ---- Nursing ---------------------------------------------------------------

const NURSING_TASK_FIELDS = [
  'name',
  'patient',
  'patient_name',
  'activity',
  'status',
  'date',
  'company',
  'title',
]

export async function fetchNursingTemplates() {
  if (!HAS_SERVER) return [...mockDb.nursingTemplates]
  try {
    return await getResource('Nursing Checklist Template', {
      fields: ['name', 'title'],
      orderBy: 'title asc',
      limit: 50,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

export async function fetchHealthcareActivities() {
  if (!HAS_SERVER) return [{ name: 'Complete checking' }]
  try {
    return await getResource('Healthcare Activity', {
      fields: ['name'],
      orderBy: 'name asc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

export async function fetchNursingTasks() {
  if (!HAS_SERVER) return [...mockDb.nursingTasks]
  try {
    return await getResource('Nursing Task', {
      fields: NURSING_TASK_FIELDS,
      orderBy: 'date desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    return []
  }
}

export async function getNursingTask(name) {
  if (!HAS_SERVER) return mockDb.nursingTasks.find((row) => row.name === name) ?? null
  return getDoc('Nursing Task', name)
}

export async function createNursingTask(data) {
  if (!HAS_SERVER) {
    const patient = mockDb.patients.find((p) => p.name === data.patient)
    const record = {
      status: 'Requested',
      ...data,
      name: `HLC-NUR-DEMO-${mockDb.nursingTasks.length + 1}`,
      patient_name: patient?.patient_name ?? data.patient,
      title: `${patient?.patient_name || data.patient} - ${data.activity}`,
    }
    mockDb.nursingTasks.unshift(record)
    return record
  }
  return sendResource('POST', 'Nursing Task', null, {
    status: 'Requested',
    ...data,
  })
}

export async function createNursingTasksFromTemplate({ template, patient, company, date }) {
  if (!HAS_SERVER) {
    return [await createNursingTask({ patient, company, activity: template, date })]
  }
  const checklist = await getDoc('Nursing Checklist Template', template)
  const created = []
  for (const task of checklist?.tasks || []) {
    created.push(await createNursingTask({
      patient,
      company,
      date,
      activity: task.activity,
      description: task.description,
      mandatory: task.mandatory ? 1 : 0,
    }))
  }
  return created
}

export async function setNursingTaskStatus(name, status) {
  if (!HAS_SERVER) {
    const row = mockDb.nursingTasks.find((item) => item.name === name)
    if (row) row.status = status
    return row
  }
  return sendResource('PUT', 'Nursing Task', name, { status })
}

// ---- Billing ---------------------------------------------------------------
// Sales Invoice list plus the healthcare helpers that find unbilled services
// and drugs. A new invoice is created with those rows as items, including
// reference_dt / reference_dn so the charge stays tied to the clinical record.

const INVOICE_FIELDS = [
  'name',
  'patient',
  'customer',
  'grand_total',
  'outstanding_amount',
  'status',
  'posting_date',
  'company',
]

const todayIso = () => new Date().toISOString().slice(0, 10)

export async function fetchSalesInvoices() {
  if (!HAS_SERVER) return [...mockDb.invoices]
  try {
    return await getResource('Sales Invoice', {
      fields: INVOICE_FIELDS,
      orderBy: 'posting_date desc',
      limit: 100,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe sales invoices unavailable:', err)
    return []
  }
}

export async function getSalesInvoice(name) {
  if (!HAS_SERVER) return mockDb.invoices.find((row) => row.name === name) ?? null
  return getDoc('Sales Invoice', name)
}

export async function fetchBillingPatients() {
  if (!HAS_SERVER) {
    return mockDb.patients.map((p) => ({
      ...p,
      customer: p.patient_name,
      company: 'BPS WellScreen Demo Hospital',
    }))
  }
  try {
    return await getResource('Patient', {
      fields: ['name', 'patient_name', 'customer', 'company'],
      orderBy: 'patient_name asc',
      limit: 200,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    return fetchPatients()
  }
}

export async function getServicesToInvoice({ patient, customer, company }) {
  if (!HAS_SERVER) {
    return mockDb.unbilledServices.filter((row) => row.patient === patient)
  }
  const message = await postMethod(
    'healthcare.healthcare.utils.get_healthcare_services_to_invoice',
    { patient, customer: customer || '', company, link_customer: customer ? 0 : 1 },
  )
  return Array.isArray(message) ? message : []
}

export async function getDrugsToInvoice({ encounter, customer }) {
  if (!HAS_SERVER) return []
  const message = await postMethod(
    'healthcare.healthcare.utils.get_drugs_to_invoice',
    { encounter, customer: customer || '', link_customer: 0 },
  )
  return Array.isArray(message) ? message : []
}

export async function createSalesInvoiceFromServices({ patient, customer, company, rows }) {
  const posting_date = todayIso()
  const items = rows.map((row) => {
    const item = {
      item_code: row.service || row.item || row.item_code,
      qty: row.qty || 1,
      rate: row.rate || 0,
      description: row.description || row.service || row.item || row.item_code,
    }
    if (row.income_account) item.income_account = row.income_account
    if (row.reference_type || row.dt) item.reference_dt = row.reference_type || row.dt
    if (row.reference_name || row.dn) item.reference_dn = row.reference_name || row.dn
    return item
  })
  if (!HAS_SERVER) {
    const record = {
      name: `ACC-SINV-DEMO-${mockDb.invoices.length + 1}`,
      patient,
      customer: customer || patient,
      company,
      posting_date,
      status: 'Draft',
      grand_total: items.reduce((sum, row) => sum + Number(row.rate) * Number(row.qty), 0),
      outstanding_amount: 0,
      items,
    }
    mockDb.invoices.unshift(record)
    return record
  }
  return sendResource('POST', 'Sales Invoice', null, {
    customer: customer || patient,
    patient,
    company,
    posting_date,
    due_date: posting_date,
    items,
  })
}

export async function submitSalesInvoice(doc) {
  if (!HAS_SERVER) {
    const row = mockDb.invoices.find((invoice) => invoice.name === doc.name)
    if (row) {
      row.status = 'Unpaid'
      row.outstanding_amount = row.grand_total
    }
    return row
  }
  return postMethod('frappe.client.submit', { doc })
}

// ---- Reports ---------------------------------------------------------------

export async function runQueryReport(reportName, filters) {
  if (!HAS_SERVER) {
    return mockDb.reports[reportName] || { columns: [], result: [] }
  }
  const params = new URLSearchParams({
    report_name: reportName,
    filters: JSON.stringify(filters || {}),
  })
  const res = await apiFetch(`/api/method/frappe.desk.query_report.run?${params}`)
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) throw new Error(frappeErrorMessage(json, `${reportName}: HTTP ${res.status}`))
  const message = json?.message || {}
  return {
    columns: message.columns || [],
    result: Array.isArray(message.result) ? message.result.filter((row) => row != null) : [],
  }
}

export async function fetchDepartmentAppointmentChart() {
  if (!HAS_SERVER) {
    return {
      labels: ['Cardiology', 'General Medicine'],
      datasets: [{ name: 'Appointments', values: [6, 4] }],
    }
  }
  const params = new URLSearchParams({
    chart_name: 'Department wise Patient Appointments',
    filters: '{}',
  })
  const res = await apiFetch(
    `/api/method/healthcare.healthcare.dashboard_chart_source.department_wise_patient_appointments.department_wise_patient_appointments.get?${params}`,
  )
  let json = null
  try {
    json = await res.json()
  } catch { /* non-JSON body */ }
  if (!res.ok) throw new Error(frappeErrorMessage(json, `Department chart: HTTP ${res.status}`))
  return json?.message || {}
}

// ---- Dashboard queries -----------------------------------------------------

export async function fetchStats() {
  if (!HAS_SERVER) return { ...mockDb.stats, demo: true }
  try {
    const [patients, appointments, encounters, vitals, labs, inpatients] =
      await Promise.all([
        countResource('Patient', [['status', '=', 'Active']]),
        countResource('Patient Appointment', [
          ['appointment_date', '=', today()],
        ]),
        countResource('Patient Encounter', [['docstatus', '=', 0]]),
        countResource('Vital Signs', [['signs_date', '=', today()]]),
        countResource('Lab Test', [['status', '=', 'Draft']]),
        countResource('Inpatient Record', [
          ['status', '=', 'Admitted'],
        ]),
      ])
    return {
      patients,
      appointmentsToday: appointments,
      openEncounters: encounters,
      vitalsToday: vitals,
      pendingLabs: labs,
      admitted: inpatients,
      demo: false,
    }
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) {
      return {
        patients: 0,
        appointmentsToday: 0,
        openEncounters: 0,
        vitalsToday: 0,
        pendingLabs: 0,
        admitted: 0,
        demo: false,
      }
    }
    console.warn('Frappe stats unavailable, using demo data:', err)
    return { ...mockDb.stats, demo: true }
  }
}

export async function fetchAppointments() {
  if (!HAS_SERVER) return mockDb.appointments
  try {
    return await getResource('Patient Appointment', {
      fields: [
        'name',
        'patient_name',
        'status',
        'appointment_type',
        'practitioner_name',
        'department',
        'appointment_date',
        'appointment_time',
      ],
      orderBy: 'appointment_date desc, appointment_time desc',
      limit: 25,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe appointments unavailable, using demo data:', err)
    return mockDb.appointments
  }
}

export async function fetchVitalAlerts() {
  if (!HAS_SERVER) return mockDb.vitals
  try {
    return await getVitalSigns({
      fields: [
        'name',
        'patient_name',
        'signs_date',
        'signs_time',
        'temperature',
        'pulse',
        'respiratory_rate',
        'bp_systolic',
        'bp_diastolic',
        'custom_glucose',
      ],
      orderBy: 'signs_date desc, signs_time desc',
      limit: 25,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe vitals unavailable, using demo data:', err)
    return mockDb.vitals
  }
}

// ---- Doctor workspace ------------------------------------------------------
// Reads and writes from Doctor_Dashboard.postman_collection.json.
// Physician logins can call the wellscreen methods. Direct reads of Patient
// Encounter, Patient Appointment, and Healthcare Practitioner return 403 for
// that role, so those screens use the methods and only open the document when
// the signed-in user is allowed to.

const WELLSCREEN = 'healthcare.healthcare.wellscreen'

function asList(message) {
  return Array.isArray(message) ? message : []
}

function localIsoDate() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

async function wellscreen(method, body) {
  return postMethod(`${WELLSCREEN}.${method}`, body ?? {})
}

export async function fetchDoctorQueue(practitioner, date) {
  if (!HAS_SERVER) {
    return mockDb.appointments
      .filter((row) => !date || row.appointment_date === date)
      .map((row) => ({
        ...row,
        practitioner: practitioner || 'HLC-PRAC-0001',
        company: 'BPS WellScreen Demo Hospital',
        journey_status: row.status,
        vitals_ready: row.patient !== 'PAT-0001',
        queue_label: row.status,
      }))
  }
  return asList(await wellscreen('doctor_queue', { practitioner, date }))
}

export async function fetchDoctorAppointments({ practitioner, date, patient } = {}) {
  if (!HAS_SERVER) {
    return mockDb.appointments.filter((row) => {
      if (patient && row.patient !== patient) return false
      if (date && row.appointment_date !== date) return false
      return true
    })
  }
  const body = {}
  if (practitioner) body.practitioner = practitioner
  if (date) body.date = date
  if (patient) body.patient = patient
  return asList(await wellscreen('list_appointments', body))
}

export async function fetchDoctorPatientView(patient, appointment) {
  if (!HAS_SERVER) {
    const person = mockDb.patients.find((row) => row.name === patient) || mockDb.patients[0]
    return {
      patient: { ...person, company: 'BPS WellScreen Demo Hospital', uid: '' },
      appointment: mockDb.appointments.find((row) => row.name === appointment) || null,
      vitals: mockDb.vitals.filter((row) => row.patient === person?.name),
      encounters: [],
      prescriptions: [],
      lab_tests: mockDb.labs.filter((row) => row.patient === person?.name),
      files: [],
    }
  }
  const body = { patient }
  if (appointment) body.appointment = appointment
  return await wellscreen('doctor_patient_view', body)
}

export async function fetchDoctorVitals(patient, limit = 10) {
  if (!HAS_SERVER) {
    return mockDb.vitals.filter((row) => !patient || row.patient === patient).slice(0, limit)
  }
  return asList(await wellscreen('list_vitals', { patient, limit }))
}

export async function fetchDoctorMembers(company) {
  if (!HAS_SERVER) {
    return mockDb.patients.map((row) => ({
      ...row,
      uid: '',
      company: 'BPS WellScreen Demo Hospital',
    }))
  }
  return getResource('Patient', {
    fields: ['name', 'patient_name', 'sex', 'dob', 'mobile', 'email', 'uid', 'company'],
    filters: company ? [['company', '=', company]] : undefined,
    orderBy: 'patient_name asc',
    limit: 200,
  })
}

export async function fetchLabQueue(status) {
  if (!HAS_SERVER) return [...mockDb.labs]
  const body = {}
  if (status) body.status = status
  return asList(await wellscreen('lab_queue', body))
}

export async function fetchPharmacyQueue(company) {
  if (!HAS_SERVER) return []
  const body = {}
  if (company) body.company = company
  return asList(await wellscreen('pharmacy_queue', body))
}

export async function fetchAppointmentTypes() {
  if (!HAS_SERVER) return mockDb.masters.appointmentTypes.map((row) => ({ name: row.name }))
  return asList(await wellscreen('list_appointment_types', {}))
}

export async function fetchHealthPassport(patient) {
  if (!HAS_SERVER) {
    const person = mockDb.patients.find((row) => row.name === patient) || null
    return {
      ok: Boolean(person),
      patient: person,
      vitals: mockDb.vitals.filter((row) => row.patient === patient),
      encounters: [],
      prescriptions: [],
      lab_tests: mockDb.labs.filter((row) => row.patient === patient),
      files: [],
      pharmacy: [],
    }
  }
  return await wellscreen('health_passport', { patient })
}

// Empty body returns the signed-in member's passport. Staff logins are asked
// for a patient name, which means this session is not a patient.
export async function fetchSessionPassport() {
  if (!HAS_SERVER) return null
  try {
    const message = await wellscreen('health_passport', {})
    return message?.patient?.name ? message : null
  } catch (err) {
    if (err instanceof AuthError) throw err
    return null
  }
}

export async function submitMyVitals(patient, vitals) {
  if (!HAS_SERVER) return { ok: true }
  return wellscreen('submit_vitals', { patient, vitals })
}

export async function bookMyAppointment(data) {
  if (!HAS_SERVER) return { ok: true, appointment: 'APT-DEMO' }
  const body = {
    patient: data.patient,
    practitioner: data.practitioner,
    appointment_date: data.appointment_date,
    appointment_time: data.appointment_time,
    appointment_type: data.appointment_type,
  }
  if (data.company) body.company = data.company
  if (data.visit_mode) body.visit_mode = data.visit_mode
  return wellscreen('book_appointment', body)
}

export async function fetchVideoJoin(appointment) {
  if (!HAS_SERVER) return { video_open: 0, video_room: null }
  return wellscreen('video_join', { appointment })
}

export async function updateMyProfile(data) {
  if (!HAS_SERVER) return { ok: true }
  const body = { patient: data.patient }
  if (data.mobile) body.mobile = data.mobile
  if (data.email) body.email = data.email
  return wellscreen('update_profile', body)
}

// Guest self-registration. register_patient is an upsert: calling it again
// with a password replaces the existing login password, and calling it with
// a mobile number sends an SMS the Guest role is not allowed to send.
// The first call therefore omits both. An existing login comes back with
// `user` set and is left unchanged. A new member is created, then a second
// call attaches the password. Mobile is saved after sign-in.
function registrationProfile(data) {
  const body = {
    first_name: data.first_name.trim(),
    sex: data.sex || 'Male',
    email: data.email.trim(),
  }
  if (data.last_name?.trim()) body.last_name = data.last_name.trim()
  if (data.dob) body.dob = data.dob
  return body
}

export async function registerPatientAccount(data) {
  if (!HAS_SERVER) {
    return {
      ok: true,
      existing: false,
      created: true,
      patient: data.first_name.trim(),
      user: data.email.trim(),
    }
  }
  const profile = registrationProfile(data)
  const found = await wellscreen('register_patient', profile)
  if (found?.user) return { ...found, existing: true }
  const made = await wellscreen('register_patient', { ...profile, password: data.password })
  return { ...made, existing: false }
}

export async function saveRegistrationMobile(data) {
  const mobile = data.mobile?.trim()
  if (!mobile) return { ok: true }
  if (!HAS_SERVER) return { ok: true }
  return wellscreen('register_patient', { ...registrationProfile(data), mobile })
}

export async function fetchAvailableSlots(practitioner, date) {
  if (!HAS_SERVER) {
    return { slots: null, error: 'This demo practitioner has no schedule.' }
  }
  try {
    const message = await wellscreen('available_slots', { practitioner, date })
    const note = typeof message?.message === 'string' ? message.message : ''
    return { slots: message, error: note }
  } catch (err) {
    if (err instanceof AuthError) throw err
    return { slots: null, error: err.message }
  }
}

export async function fetchPractitionerList(company) {
  if (!HAS_SERVER) {
    return mockDb.masters.practitioners.map((row) => ({
      name: row.name,
      practitioner_name: row.practitioner_name,
      department: row.department,
      company: 'BPS WellScreen Demo Hospital',
      user_id: '',
      status: row.status,
    }))
  }
  const body = {}
  if (company) body.company = company
  return asList(await wellscreen('list_practitioners', body))
}

export async function readIfAllowed(doctype, name) {
  if (!name) return { doc: null, denied: false }
  if (!HAS_SERVER) return { doc: null, denied: true }
  try {
    return { doc: await getDoc(doctype, name), denied: false }
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return { doc: null, denied: true }
    throw err
  }
}

export async function fetchNameOptions(doctype) {
  if (!HAS_SERVER) return []
  try {
    const rows = await getResource(doctype, {
      fields: ['name'],
      orderBy: 'name asc',
      limit: 80,
    })
    return rows.map((row) => row.name).filter(Boolean)
  } catch (err) {
    if (err instanceof AuthError) throw err
    return []
  }
}

async function busiestPractitioner(pool, date) {
  let best = pool[0] || null
  let bestCount = -1
  for (const row of pool) {
    try {
      const queue = await fetchDoctorQueue(row.name, date)
      if (queue.length > bestCount) {
        best = row
        bestCount = queue.length
      }
    } catch (err) {
      if (err instanceof AuthError) throw err
    }
  }
  return best
}

// Practitioners linked to the signed-in user. Administrator is not a
// practitioner; the Doctor Dashboard collection uses HLC-PRAC-2026-00012.
export async function fetchLinkedPractitioners() {
  const context = await fetchDoctorContext()
  return context.mine
}

const ADMIN_PRACTITIONER = 'HLC-PRAC-2026-00012'

export async function fetchDoctorContext(date = localIsoDate()) {
  if (!HAS_SERVER) {
    const practitioners = mockDb.masters.practitioners
      .filter((row) => row.status !== 'Disabled')
      .map((row) => ({
        name: row.name,
        practitioner_name: row.practitioner_name,
        department: row.department,
        company: 'BPS WellScreen Demo Hospital',
        user_id: '',
        status: row.status,
      }))
    return { user: 'Demo', practitioners, mine: [], selected: practitioners[0] || null }
  }
  const user = await getSessionUser()
  const all = await fetchPractitionerList()
  const mine = all.filter((row) => row.user_id && row.user_id === user)
  let pool = mine
  let selected = null
  if (mine.length > 1) selected = await busiestPractitioner(mine, date)
  else if (mine.length === 1) selected = mine[0]
  else {
    const bps = all.filter((row) => row.company === 'BPS')
    pool = bps.length ? bps : all
    selected = pool.find((row) => row.name === ADMIN_PRACTITIONER)
      || pool[0]
      || null
  }
  return {
    user,
    practitioners: pool,
    mine,
    selected,
  }
}

export async function startConsultation(appointment) {
  if (!HAS_SERVER) return { ok: true, encounter: 'ENC-DEMO' }
  return wellscreen('start_consultation', { appointment })
}

export async function saveExamination({ encounter, notes, diagnosis, advice }) {
  if (!HAS_SERVER) return { ok: true, encounter }
  const body = { encounter }
  if (notes) body.notes = notes
  if (diagnosis) body.diagnosis = diagnosis
  if (advice) body.advice = advice
  return wellscreen('save_examination', body)
}

export async function createDoctorPrescription(data) {
  if (!HAS_SERVER) return { ok: true, prescription: 'WPO-DEMO', pharmacy_status: 'Prescribed' }
  const body = {
    patient: data.patient,
    medication: data.medication,
    dosage: data.dosage,
    period: data.period,
    quantity: Number(data.quantity),
    instructions: data.instructions,
  }
  if (data.appointment) body.appointment = data.appointment
  if (data.encounter) body.encounter = data.encounter
  return wellscreen('create_prescription', body)
}

export async function createDoctorLabOrder(data) {
  if (!HAS_SERVER) return { ok: true, lab_test: 'LAB-DEMO' }
  const body = { patient: data.patient, template: data.template }
  if (data.appointment) body.appointment = data.appointment
  if (data.practitioner) body.practitioner = data.practitioner
  return wellscreen('create_lab_order', body)
}

export async function completeConsultation({ appointment, encounter }) {
  if (!HAS_SERVER) return { ok: true }
  return wellscreen('complete_consultation', { appointment, encounter })
}

export async function fetchLabTests() {
  if (!HAS_SERVER) return mockDb.labs
  try {
    return await getResource('Lab Test', {
      fields: [
        'name',
        'patient',
        'patient_name',
        'template',
        'lab_test_name',
        'status',
        'result_date',
      ],
      orderBy: 'modified desc',
      limit: 25,
    })
  } catch (err) {
    if (err instanceof AuthError) throw err
    if (err instanceof PermissionError) return []
    console.warn('Frappe lab tests unavailable, using demo data:', err)
    return mockDb.labs
  }
}
