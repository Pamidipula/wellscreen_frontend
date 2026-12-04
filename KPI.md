# KPI Definitions — BPS WellScreen Dashboard

Derived from the modules and Frappe Health doctypes already present in this project
(`src/App.jsx`, `src/components/*Page.jsx`, `src/api/frappe.js`, README "Data used" table).

## Implementation status

Built as the **KPIs tab** (`src/components/KpiPage.jsx`, charts in
`KpiCharts.jsx`, all maths in `src/utils/kpi.js`). Everything is computed
client-side from records the existing modules already fetch, so no KPI shows a
number the other tabs can't account for.

**Shipped** — 6 stat tiles (patients registered · screening coverage · abnormal
findings · raised blood pressure · no-show rate · open follow-ups) and 7 charts
(screening volume over time, appointment outcomes, vital-sign findings, BMI
distribution, age distribution, gender split, practitioner workload). Each chart
has a table-view twin and a hover/focus tooltip; every label is translated.

**Blocked by empty doctypes on the server** (they would render as zeroes, so
they were left out until the data exists): average length of stay, bed
occupancy, admissions/discharges trend — `Inpatient Record` is empty; OPD
visits, encounters, top diagnoses/complaints, repeat-visit rate —
`Patient Encounter` is empty; lab turnaround time — no completed `Lab Test`.

**Deliberately degenerate, so omitted**: appointment-type distribution (all
current appointments share one type) and lab/procedure status breakdowns (2 and
4 records, all Draft) — the follow-ups tile already carries those counts.

## 1. Stat-card KPIs (single number, current snapshot)

These match the existing `StatCard` pattern on the Dashboard tab (`src/App.jsx:131-138`).

| KPI | Module | Doctype / filter | Source function |
| --- | --- | --- | --- |
| Active patients | Patients | `Patient` where `status = Active` | `fetchStats()` → `stats.patients` |
| Appointments today | Appointments | `Patient Appointment` where date = today | `stats.appointmentsToday` |
| Open encounters | Dashboard | `Patient Encounter` where `docstatus = 0` (draft) | `stats.openEncounters` |
| Vitals recorded (today) | Vital Signs | `Vital Signs` where date = today | `stats.vitalsToday` |
| Pending lab tests | Lab Tests | `Lab Test` where status = pending | `stats.pendingLabs` |
| Inpatients admitted | Inpatient | `Inpatient Record` where `status = Admitted` | `stats.admitted` |
| Abnormal vitals (current) | Vital Signs | count where temp ≥ 38°C, pulse ≥100/≤50, RR ≥22, BP ≥140/90 (`src/utils/vitals.js`) | derived client-side from `fetchVitalAlerts()` |
| Pending procedures | Procedures | `Clinical Procedure` where status in (Draft, Pending, In Progress) | new — needs `fetchProcedures()` count |

## 2. New KPIs to add (not yet on the Dashboard)

| KPI | Module | Definition |
| --- | --- | --- |
| New patients (this week/month) | Patients | count of `Patient` created in period |
| Appointment no-show rate | Appointments | cancelled / total appointments in period |
| Avg. length of stay | Inpatient | avg(discharge_date − admission_date) for discharged records |
| Bed occupancy | Inpatient | admitted ÷ total available beds (Healthcare Service Unit of type bed) |
| Lab turnaround time | Lab Tests | avg(result_date − order_date) |
| Procedure completion rate | Procedures | Completed ÷ total in period |

## 3. Chart-based KPIs (trend / breakdown, not single numbers)

| Chart | Type | Data |
| --- | --- | --- |
| Appointments over time | Line/area, daily for last 30 days | `Patient Appointment` grouped by date |
| Appointment status breakdown | Donut/bar | count grouped by status (Scheduled, Checked In, Closed, Cancelled) |
| Appointment type distribution | Bar | count grouped by `appointment_type` |
| Patient growth | Line, cumulative | new `Patient` records over time |
| Vitals alerts trend | Stacked bar, daily | out-of-range readings grouped by vital (temp/pulse/RR/BP) |
| Lab tests: pending vs completed | Stacked bar or donut | `Lab Test` grouped by status |
| Inpatient admissions/discharges | Line, daily/weekly | `Inpatient Record` events over time |
| Procedure status breakdown | Bar | `Clinical Procedure` grouped by status |
| Practitioner workload | Horizontal bar | appointments/procedures grouped by practitioner |

## 4. KPIs grounded in standard Frappe Health doctypes

These use doctypes/fields that exist in stock Frappe Health but aren't queried
by this app yet (`src/api/frappe.js` currently only touches Patient, Vital
Signs, Inpatient Record, Patient Appointment, Clinical Procedure, Lab Test,
and the Masters). Each can be pulled with the same `countResource` /
`getResource` helpers already in `frappe.js`.

| KPI | Doctype | Filter / aggregation |
| --- | --- | --- |
| OPD visits today | `Patient Encounter` | `encounter_date = today` (submitted, `docstatus = 1`) |
| Encounters this month | `Patient Encounter` | `encounter_date` between month start/end |
| Fee validity utilization | `Fee Validity` | active (`valid_till >= today`) ÷ total issued this period |
| Prescriptions issued | `Patient Encounter` → `drug_prescription` child table | count of rows across encounters in period |
| Lab samples pending collection | `Sample Collection` | `status = 'Pending'` (or no linked collection yet on submitted `Lab Test`) |
| Top diagnoses | `Patient Encounter Diagnosis` (child of `Patient Encounter`) | group by `diagnosis`, count desc |
| Top complaints | `Patient Encounter Symptom` / `Complaint` | group by `complaint`, count desc |
| Inpatient medication compliance | `Inpatient Medication Entry` | `is_completed` ÷ total scheduled for period |
| Bed/service-unit occupancy | `Healthcare Service Unit` | `occupancy_status = 'Occupied'` ÷ total units where `is_group = 0` and `service_unit_type` = bed-type |
| Insurance claim volume | `Healthcare Insurance Claim` (if Insurance app enabled) | count by `status` (Submitted/Approved/Rejected) |
| Practitioner schedule utilization | `Practitioner Schedule` vs `Patient Appointment` | booked slots ÷ available slots per practitioner per day |
| Referrals made | `Patient Referral` | count in period, grouped by `referred_to` |
| Immunizations given | `Immunization` (if enabled) | count in period |
| Therapy sessions completed | `Therapy Session` | `status = 'Completed'` ÷ total scheduled |
| Patient age/gender mix | `Patient` | group by computed age band and `sex` |
| Repeat visit rate | `Patient Encounter` | patients with >1 encounter in period ÷ total patients seen |

Notes:
- `docstatus`: Frappe submittable doctypes use `0` = Draft, `1` = Submitted,
  `2` = Cancelled — the existing "Open encounters" KPI already filters on
  this (`frappe.js:568`).
- Some doctypes above (`Healthcare Insurance Claim`, `Immunization`,
  `Therapy Session`) only exist if the corresponding Frappe Health add-on
  module is installed on the target server — verify with
  `GET /api/method/frappe.client.get_list?doctype=DocType&filters=[["module","=","Healthcare"]]`
  or by checking the server's installed apps before wiring these up.

## 5. Suggested placement

- **Dashboard tab**: keep existing 6 stat cards, add "Abnormal vitals" and "Pending procedures" cards.
- **New "Analytics" tab**: houses the chart-based KPIs above, one panel per chart, reusing the existing `panel-grid` layout style from `src/App.jsx:140-144`.
- **Per-module pages** (`PatientsPage`, `AppointmentsPage`, etc.): optional small stat strip at top (e.g. status breakdown counts) using `StatCard`.

ession with:
  grok --resume 01a0c73d-3d34-7e71-b7c9-592dc120e599

  grok --resume 01a0cd5f-030f-7f03-9749-b12f20085547
