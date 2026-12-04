// Simple normal-range checks shared by the dashboard alerts panel and the
// Vital Signs module. Values may arrive as strings from Frappe.

export const checks = {
  temperature: (v) => Number(v.temperature) >= 38,
  pulse: (v) => Number(v.pulse) >= 100 || (v.pulse != null && Number(v.pulse) <= 50),
  respiratory_rate: (v) => Number(v.respiratory_rate) >= 22,
  bp: (v) => Number(v.bp_systolic) >= 140 || Number(v.bp_diastolic) >= 90,
  // Random/screening range: hypo < 70, impaired/high ≥ 140 mg/dL.
  glucose: (v) => {
    if (v.glucose == null || v.glucose === '') return false
    const n = Number(v.glucose)
    return n < 70 || n >= 140
  },
}

export function isAbnormal(v) {
  return (
    checks.temperature(v) ||
    checks.pulse(v) ||
    checks.respiratory_rate(v) ||
    checks.bp(v) ||
    checks.glucose(v)
  )
}
