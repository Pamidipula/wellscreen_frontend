# Health Passport — Staff User Manual

**Version 1.0 · August 2026 · BPS Tech**

This manual is for clinic staff: nurses, screening desk, front desk, and supervisors.

- English PDF: [`docs/Health-Passport-User-Manual.pdf`](docs/Health-Passport-User-Manual.pdf)
- Thai PDF: [`docs/Health-Passport-User-Manual-TH.pdf`](docs/Health-Passport-User-Manual-TH.pdf)
- Thai markdown: [`USER_MANUAL.th.md`](USER_MANUAL.th.md)

Health Passport is the screening dashboard on top of **the clinic health system**. Records you create here are stored in the clinic system.

---

## 1. What Health Passport is

Use it to:

- See today’s activity (patients, appointments, vitals, pending labs, inpatients)
- Register and update patients
- Book appointments and check patients in
- Record vital signs (including glucose), with out-of-range values in red
- Order lab tests, enter results, and record sample collections
- View inpatient records (read-only) and schedule clinical procedures
- Switch the whole interface between **English** and **Thai** (TH / EN)

The clinic health system remains the clinical system of record. Admissions and discharges start from **clinical encounters**, not from this app.

## 2. Sign in and sign out

1. Open the Health Passport address your administrator gave you.
2. Sign in with the same **username and password** you use for the clinic health system.
3. After sign-in, the dashboard loads and your name is at the top right.
4. Select **Logout** at the end of the shift.

If you are sent back to sign-in, the session expired — sign in again. Unsaved form data is lost.

## 3. Header, search, and language

| Control | What it does |
| --- | --- |
| **Find patients** | Filters the current list by patient name, ID, or (on Patients) mobile. Also filters appointments, vitals, labs, and procedures by patient name. |
| **TH / EN** | Thai or English labels. Remembered in this browser. |
| **Menu** (phone) | Opens the module list on a narrow screen. |

Modules: Dashboard · KPIs · Patients · Appointments · Vital Signs · Lab Tests · Inpatient · Procedures · Masters.

## 4. Dashboard

Six counters: Active patients, Appointments today, Open encounters, Vitals recorded (today), Pending lab tests (Draft), Inpatients admitted.

Three panels:

- **Vital Sign Alerts** — out-of-range readings (see [thresholds](#13-abnormal-vital-sign-thresholds))
- **Appointments** — recent bookings
- **Lab Tests** — recent tests

Open the matching module for the full list and forms.

## 5. KPIs

Tiles: patients registered, screening coverage, abnormal findings, raised blood pressure, no-show rate, open follow-ups. Each may show On track / Watch / Needs attention.

Charts (each has a **Table** toggle): screening volume, appointment outcomes, vital-sign findings, BMI, age, gender, practitioner workload.

## 6. Patients

- Search by name, ID, or mobile. Filter Active / Disabled.
- **+ New Patient** — first name is required; then last name, gender, date of birth, mobile, email, blood group, status.
- Open a row for identity plus that patient’s vitals, appointments, and lab tests.
- **Edit** to change details.

Search before you create — avoid duplicate patients.

## 7. Appointments

- Filter by status (Scheduled, Open, Checked In, Closed, Completed, Cancelled, No Show).
- **+ Book Appointment** — patient, type, and practitioner are required. Type fills default duration.
- On the appointment: **Check In**, **Close Visit**, or **Cancel Appointment**.

If the form says masters are empty, create Appointment Types and Healthcare Practitioners in the clinic system first (they also appear under Masters).

## 8. Vital Signs

- Filter **All Readings** or **Abnormal Only**. Abnormal values are red.
- **+ Record Vitals** — choose patient, confirm date/time, enter any combination of measurements. Empty fields are skipped.

| Field | Unit |
| --- | --- |
| Temperature | °C |
| Pulse | beats / min |
| Respiratory rate | / min |
| BP systolic / diastolic | mmHg |
| Glucose | mg/dL |
| Height | metres (e.g. 1.65, not 165) |
| Weight | kg |

## 9. Lab Tests and Sample Collection

Two tabs on the **Lab Tests** module.

**Lab Tests**

- **+ New Lab Test** — patient and template required.
- Open a row to enter parameter results and **Save Results**.
- Statuses: Draft, Completed, Approved, Rejected, Cancelled (set by the clinic workflow).

**Sample Collection**

- **+ New Sample** — patient required; sample type, collected on, and notes optional.
- Statuses: Pending, Partly Collected, Collected.

Lab Test Templates and Lab Test Samples must exist in the clinic system first.

## 10. Inpatient

Read-only list of Inpatient Records. Filter Admission Scheduled / Admitted / Discharge Scheduled / Discharged. Admit and discharge in the clinic system.

## 11. Procedures

Filter Draft / Pending / In Progress / Completed / Cancelled. **+ New Procedure** needs a patient and a Clinical Procedure Template.

## 12. Masters

Read-only look-ups: Practitioners, Departments, Appointment Types, Lab Test Templates, Service Units. Header search filters every column of the open tab.

## 13. Abnormal vital-sign thresholds

Screening flags (not a diagnosis):

| Measure | Flagged when |
| --- | --- |
| Temperature | ≥ 38.0 °C |
| Pulse | ≥ 100 or ≤ 50 / min |
| Respiratory rate | ≥ 22 / min |
| Blood pressure | Systolic ≥ 140 or diastolic ≥ 90 mmHg |
| Glucose | < 70 or ≥ 140 mg/dL |

BMI (from height and weight): underweight &lt; 18.5, normal 18.5–24.9, overweight 25–29.9, obese ≥ 30.

## 14. Troubleshooting

| What you see | What to do |
| --- | --- |
| Sign-in rejected | Use the user account. Confirm Healthcare roles. |
| Yellow “Demo data” banner | Not connected to the clinic system — do not record real visits. |
| “Invalid Request” on Save | Sign out, hard-refresh (Ctrl+Shift+R), sign in, save again. |
| Empty form drop-downs | Create the missing master in the clinic system; check Masters. |
| Cannot admit here | Expected — use a clinical encounter in the clinic system. |
| Sent back to sign-in | Session expired. Sign in again. |

**At the desk:** search before create; record vitals on the right patient; check in on arrival; order the lab then record the sample; sign out at shift end.
