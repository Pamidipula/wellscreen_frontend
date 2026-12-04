// Demo data shown when no Frappe Health server is configured in .env,
// so the dashboard renders end-to-end out of the box.

// Clinical dates are relative to today so the trend charts have something in
// their window whenever the demo is opened.
const day = (offset) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}

export const mockDb = {
  patients: [
    { name: 'PAT-0001', patient_name: 'Ananya Rao', first_name: 'Ananya', last_name: 'Rao', sex: 'Female', dob: '1988-03-12', mobile: '9876500011', email: 'ananya@example.com', blood_group: 'O Positive', status: 'Active' },
    { name: 'PAT-0002', patient_name: 'Vikram Shah', first_name: 'Vikram', last_name: 'Shah', sex: 'Male', dob: '1975-11-02', mobile: '9876500022', email: 'vikram@example.com', blood_group: 'B Positive', status: 'Active' },
    { name: 'PAT-0003', patient_name: 'Somchai P.', first_name: 'Somchai', last_name: 'P.', sex: 'Male', dob: '1969-07-21', mobile: '9876500033', email: 'somchai@example.com', blood_group: 'A Negative', status: 'Active' },
    { name: 'PAT-0004', patient_name: 'Lakshmi Devi', first_name: 'Lakshmi', last_name: 'Devi', sex: 'Female', dob: '1992-01-30', mobile: '9876500044', email: 'lakshmi@example.com', blood_group: 'AB Positive', status: 'Active' },
    { name: 'PAT-0005', patient_name: 'Rahul Verma', first_name: 'Rahul', last_name: 'Verma', sex: 'Male', dob: '2001-09-15', mobile: '9876500055', email: 'rahul@example.com', blood_group: 'O Negative', status: 'Disabled' },
    { name: 'PAT-0006', patient_name: 'Grace Lim', first_name: 'Grace', last_name: 'Lim', sex: 'Female', dob: '2016-05-08', mobile: '9876500066', email: 'grace@example.com', blood_group: 'A Positive', status: 'Active' },
  ],

  stats: {
    patients: 128,
    appointmentsToday: 14,
    openEncounters: 6,
    vitalsToday: 22,
    pendingLabs: 9,
    admitted: 4,
  },

  appointments: [
    { name: 'APT-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', status: 'Scheduled', appointment_type: 'Consultation', practitioner_name: 'Dr. Meera Iyer', department: 'Cardiology', appointment_date: day(0), appointment_time: '09:30:00' },
    { name: 'APT-0002', patient: 'PAT-0002', patient_name: 'Vikram Shah', status: 'Checked In', appointment_type: 'Follow Up', practitioner_name: 'Dr. Arjun Nair', department: 'Orthopedics', appointment_date: day(0), appointment_time: '10:00:00' },
    { name: 'APT-0003', patient: 'PAT-0003', patient_name: 'Somchai P.', status: 'Open', appointment_type: 'Consultation', practitioner_name: 'Dr. Meera Iyer', department: 'Cardiology', appointment_date: day(1), appointment_time: '10:45:00' },
    { name: 'APT-0004', patient: 'PAT-0004', patient_name: 'Lakshmi Devi', status: 'Scheduled', appointment_type: 'Screening', practitioner_name: 'Dr. Sunil Gupta', department: 'General Medicine', appointment_date: day(-1), appointment_time: '11:15:00' },
    { name: 'APT-0005', patient: 'PAT-0005', patient_name: 'Rahul Verma', status: 'Cancelled', appointment_type: 'Follow Up', practitioner_name: 'Dr. Arjun Nair', department: 'Orthopedics', appointment_date: day(2), appointment_time: '12:00:00' },
    { name: 'APT-0006', patient: 'PAT-0006', patient_name: 'Grace Lim', status: 'Scheduled', appointment_type: 'Vaccination', practitioner_name: 'Dr. Sunil Gupta', department: 'Pediatrics', appointment_date: day(-2), appointment_time: '14:30:00' },
  ],

  vitals: [
    { name: 'VS-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', signs_date: day(0), signs_time: '08:55:00', temperature: 38.6, pulse: 104, respiratory_rate: 21, bp_systolic: 146, bp_diastolic: 94, glucose: 186 },
    { name: 'VS-0002', patient: 'PAT-0002', patient_name: 'Vikram Shah', signs_date: day(0), signs_time: '09:40:00', temperature: 36.8, pulse: 72, respiratory_rate: 15, bp_systolic: 118, bp_diastolic: 78, glucose: 92 },
    { name: 'VS-0003', patient: 'PAT-0003', patient_name: 'Somchai P.', signs_date: day(-1), signs_time: '10:20:00', temperature: 37.1, pulse: 88, respiratory_rate: 17, bp_systolic: 152, bp_diastolic: 98, glucose: 118 },
    { name: 'VS-0004', patient: 'PAT-0004', patient_name: 'Lakshmi Devi', signs_date: day(-2), signs_time: '16:05:00', temperature: 36.5, pulse: 64, respiratory_rate: 14, bp_systolic: 110, bp_diastolic: 72, glucose: 88 },
    { name: 'VS-0005', patient: 'PAT-0005', patient_name: 'Rahul Verma', signs_date: day(-3), signs_time: '11:30:00', temperature: 39.2, pulse: 112, respiratory_rate: 24, bp_systolic: 128, bp_diastolic: 84, glucose: 214 },
  ],

  masters: {
    practitioners: [
      { name: 'HLC-PRAC-0001', practitioner_name: 'Dr. Meera Iyer', department: 'Cardiology', mobile_phone: '9876511111', status: 'Active' },
      { name: 'HLC-PRAC-0002', practitioner_name: 'Dr. Arjun Nair', department: 'Orthopedics', mobile_phone: '9876522222', status: 'Active' },
      { name: 'HLC-PRAC-0003', practitioner_name: 'Dr. Sunil Gupta', department: 'General Medicine', mobile_phone: '9876533333', status: 'Active' },
      { name: 'HLC-PRAC-0004', practitioner_name: 'Dr. Nok Chaiyasit', department: 'Pediatrics', mobile_phone: '9876544444', status: 'Disabled' },
    ],
    departments: [
      { name: 'Cardiology', department: 'Cardiology' },
      { name: 'Dermatology', department: 'Dermatology' },
      { name: 'General Medicine', department: 'General Medicine' },
      { name: 'Orthopedics', department: 'Orthopedics' },
      { name: 'Pediatrics', department: 'Pediatrics' },
    ],
    appointmentTypes: [
      { name: 'Consultation', appointment_type: 'Consultation', default_duration: 15 },
      { name: 'Follow Up', appointment_type: 'Follow Up', default_duration: 10 },
      { name: 'Screening', appointment_type: 'Screening', default_duration: 20 },
      { name: 'Vaccination', appointment_type: 'Vaccination', default_duration: 10 },
    ],
    labTemplates: [
      { name: 'CBC', lab_test_name: 'Complete Blood Count', lab_test_code: 'CBC', lab_test_group: 'Hematology' },
      { name: 'HBA1C', lab_test_name: 'HbA1c', lab_test_code: 'HBA1C', lab_test_group: 'Biochemistry' },
      { name: 'LIPID', lab_test_name: 'Lipid Profile', lab_test_code: 'LIPID', lab_test_group: 'Biochemistry' },
      { name: 'TSH', lab_test_name: 'Thyroid Panel', lab_test_code: 'TSH', lab_test_group: 'Endocrinology' },
    ],
    serviceUnits: [
      { name: 'All Healthcare Service Units', healthcare_service_unit_name: 'All Healthcare Service Units', service_unit_type: '', occupancy_status: '', is_group: 1, company: 'BPS WellScreen Demo Hospital' },
      { name: 'General Ward A', healthcare_service_unit_name: 'General Ward A', service_unit_type: 'Ward', occupancy_status: 'Occupied', is_group: 0, company: 'BPS WellScreen Demo Hospital' },
      { name: 'ICU 1', healthcare_service_unit_name: 'ICU 1', service_unit_type: 'ICU', occupancy_status: 'Occupied', is_group: 0, company: 'BPS WellScreen Demo Hospital' },
      { name: 'OPD Room 1', healthcare_service_unit_name: 'OPD Room 1', service_unit_type: 'Consultation Room', occupancy_status: 'Vacant', is_group: 0, company: 'BPS WellScreen Demo Hospital' },
    ],
  },

  observationTemplates: [
    { name: 'CBC', observation: 'CBC', observation_category: 'Laboratory' },
  ],

  observations: [
    { name: 'HLC-OBS-DEMO-1', patient: 'PAT-0001', patient_name: 'Ananya Rao', observation_template: 'CBC', observation_category: 'Laboratory', status: 'Preliminary', posting_date: day(0), company: 'BPS WellScreen Demo Hospital', result_data: '13.5' },
  ],

  diagnosticReports: [
    { name: 'DIA-RPT-DEMO-1', patient: 'PAT-0003', patient_name: 'Somchai P.', status: 'Open', company: 'BPS WellScreen Demo Hospital', title: 'CBC report' },
  ],

  nursingTemplates: [
    { name: 'Post Physiotherapy', title: 'Post Physiotherapy' },
  ],

  nursingTasks: [
    { name: 'HLC-NUR-DEMO-1', patient: 'PAT-0001', patient_name: 'Ananya Rao', activity: 'Complete checking', status: 'Requested', date: day(0), company: 'BPS WellScreen Demo Hospital', title: 'Ananya Rao - Complete checking' },
  ],

  procedures: [
    { name: 'CPR-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', procedure_template: 'Echocardiogram', practitioner_name: 'Dr. Meera Iyer', status: 'Completed', start_date: '2026-07-28', start_time: '10:30:00', medical_department: 'Cardiology', notes: 'Routine echo, normal LV function.' },
    { name: 'CPR-0002', patient: 'PAT-0002', patient_name: 'Vikram Shah', procedure_template: 'Knee Aspiration', practitioner_name: 'Dr. Arjun Nair', status: 'In Progress', start_date: '2026-07-30', start_time: '09:45:00', medical_department: 'Orthopedics', notes: '' },
    { name: 'CPR-0003', patient: 'PAT-0006', patient_name: 'Grace Lim', procedure_template: 'Nebulization', practitioner_name: 'Dr. Sunil Gupta', status: 'Draft', start_date: '2026-07-30', start_time: '11:00:00', medical_department: 'Pediatrics', notes: '' },
    { name: 'CPR-0004', patient: 'PAT-0003', patient_name: 'Somchai P.', procedure_template: 'Wound Dressing', practitioner_name: 'Dr. Meera Iyer', status: 'Pending', start_date: '2026-07-29', start_time: '15:20:00', medical_department: 'General Medicine', notes: 'Daily dressing change.' },
  ],

  invoices: [
    { name: 'ACC-SINV-DEMO-0001', patient: 'PAT-0001', customer: 'Ananya Rao', company: 'BPS WellScreen Demo Hospital', posting_date: day(0), status: 'Draft', grand_total: 500, outstanding_amount: 500, items: [{ item_code: 'OP Consultation', qty: 1, rate: 500, amount: 500, description: 'OP Consultation' }] },
    { name: 'ACC-SINV-DEMO-0002', patient: 'PAT-0003', customer: 'Somchai P.', company: 'BPS WellScreen Demo Hospital', posting_date: day(-1), status: 'Unpaid', grand_total: 850, outstanding_amount: 850, items: [{ item_code: 'OP Consultation', qty: 1, rate: 500, amount: 500 }, { item_code: 'CBC', qty: 1, rate: 350, amount: 350 }] },
  ],

  unbilledServices: [
    { patient: 'PAT-0001', reference_type: 'Patient Appointment', reference_name: 'APT-0001', service: 'OP Consultation', qty: 1, rate: 500, income_account: 'Sales - B' },
  ],

  reports: {
    'Diagnosis Trends': {
      columns: [
        { fieldname: 'diagnosis', label: 'Diagnosis' },
        { fieldname: 'sep', label: 'Sep' },
        { fieldname: 'total', label: 'Total' },
      ],
      result: [{ diagnosis: 'Type 2 Diabetes', sep: 2, total: 2 }],
    },
    'Patient Appointment Analytics': {
      columns: [
        { fieldname: 'appointment_date', label: 'Date' },
        { fieldname: 'count', label: 'Appointments' },
      ],
      result: [{ appointment_date: day(0), count: 4 }],
    },
    'Lab Test Report': {
      columns: [
        { fieldname: 'test', label: 'Lab Test' },
        { fieldname: 'patient_name', label: 'Patient Name' },
        { fieldname: 'status', label: 'Status' },
      ],
      result: [{ test: 'LAB-0001', patient_name: 'Ananya Rao', status: 'Completed' }],
    },
    'Inpatient Medication Orders': {
      columns: [
        { fieldname: 'patient', label: 'Patient' },
        { fieldname: 'drug_name', label: 'Drug Name' },
        { fieldname: 'dosage', label: 'Dosage' },
      ],
      result: [],
    },
  },

  serviceRequests: [
    { name: 'HSR-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', template_dt: 'Lab Test Template', template_dn: 'CBC', status: 'active-Request Status', order_date: day(0), order_time: '09:00:00', practitioner: 'Dr. Meera Iyer', company: 'BPS WellScreen Demo Hospital', quantity: 1, docstatus: 0 },
    { name: 'HSR-0002', patient: 'PAT-0002', patient_name: 'Vikram Shah', template_dt: 'Clinical Procedure Template', template_dn: 'Knee Aspiration', status: 'draft-Request Status', order_date: day(0), order_time: '11:30:00', practitioner: 'Dr. Arjun Nair', company: 'BPS WellScreen Demo Hospital', quantity: 1, docstatus: 0 },
  ],

  medicationRequests: [
    { name: 'HMR-0001', patient: 'PAT-0003', patient_name: 'Somchai P.', medication_item: 'Cetirizine 10 mg', status: 'active-Medication Request Status', order_date: day(0), order_time: '08:30:00', practitioner: 'Dr. Meera Iyer', dosage: '0-0-1', dosage_form: 'Tablet', quantity: 5, company: 'BPS WellScreen Demo Hospital', docstatus: 0 },
    { name: 'HMR-0002', patient: 'PAT-0001', patient_name: 'Ananya Rao', medication_item: 'Amlodipine 5 mg', status: 'draft-Medication Request Status', order_date: day(-1), order_time: '14:00:00', practitioner: 'Dr. Meera Iyer', dosage: '1-0-0', dosage_form: 'Tablet', quantity: 30, company: 'BPS WellScreen Demo Hospital', docstatus: 0 },
  ],

  procedureTemplates: [
    { name: 'Echocardiogram', template: 'Echocardiogram', medical_department: 'Cardiology' },
    { name: 'Knee Aspiration', template: 'Knee Aspiration', medical_department: 'Orthopedics' },
    { name: 'Nebulization', template: 'Nebulization', medical_department: 'Pediatrics' },
    { name: 'Wound Dressing', template: 'Wound Dressing', medical_department: 'General Medicine' },
  ],

  inpatients: [
    { name: 'IPR-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', status: 'Admitted', scheduled_date: '2026-07-28', admitted_datetime: '2026-07-28 14:30:00', company: 'BPS WellScreen Demo Hospital', primary_practitioner: 'Dr. Meera Iyer', medical_department: 'Cardiology' },
    { name: 'IPR-0002', patient: 'PAT-0002', patient_name: 'Vikram Shah', status: 'Admission Scheduled', scheduled_date: '2026-08-02', admitted_datetime: null, company: 'BPS WellScreen Demo Hospital', primary_practitioner: 'Dr. Arjun Nair', medical_department: 'Orthopedics' },
    { name: 'IPR-0003', patient: 'PAT-0003', patient_name: 'Somchai P.', status: 'Discharge Scheduled', scheduled_date: '2026-07-26', admitted_datetime: '2026-07-26 09:15:00', company: 'BPS WellScreen Demo Hospital', primary_practitioner: 'Dr. Meera Iyer', medical_department: 'Cardiology' },
    { name: 'IPR-0004', patient: 'PAT-0005', patient_name: 'Rahul Verma', status: 'Discharged', scheduled_date: '2026-07-20', admitted_datetime: '2026-07-20 11:00:00', discharge_datetime: '2026-07-25 16:45:00', company: 'BPS WellScreen Demo Hospital', primary_practitioner: 'Dr. Sunil Gupta', medical_department: 'General Medicine' },
  ],

  labs: [
    { name: 'LAB-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', template: 'CBC', lab_test_name: 'Complete Blood Count', status: 'Completed', date: day(-2), result_date: day(-1), practitioner_name: 'Dr. Meera Iyer', sample: 'SC-0001', normal_test_items: [{ name: 'ntr-1', lab_test_name: 'Hemoglobin', result_value: '13.5', lab_test_uom: 'g/dL' }, { name: 'ntr-2', lab_test_name: 'WBC', result_value: '7.2', lab_test_uom: '10^3/uL' }] },
    { name: 'LAB-0002', patient: 'PAT-0003', patient_name: 'Somchai P.', template: 'LIPID', lab_test_name: 'Lipid Profile', status: 'Draft', date: day(0), result_date: null, practitioner_name: 'Dr. Meera Iyer', sample: null, normal_test_items: [{ name: 'ntr-3', lab_test_name: 'LDL', result_value: '', lab_test_uom: 'mg/dL' }] },
    { name: 'LAB-0003', patient: 'PAT-0002', patient_name: 'Vikram Shah', template: 'HBA1C', lab_test_name: 'HbA1c', status: 'Draft', date: day(-1), result_date: null, practitioner_name: 'Dr. Arjun Nair', sample: 'SC-0002', normal_test_items: [{ name: 'ntr-4', lab_test_name: 'HbA1c', result_value: '', lab_test_uom: '%' }] },
    { name: 'LAB-0004', patient: 'PAT-0006', patient_name: 'Grace Lim', template: 'TSH', lab_test_name: 'Thyroid Panel', status: 'Approved', date: day(-3), result_date: day(-2), practitioner_name: 'Dr. Sunil Gupta', sample: null, normal_test_items: [] },
    { name: 'LAB-0005', patient: 'PAT-0005', patient_name: 'Rahul Verma', template: 'CBC', lab_test_name: 'Complete Blood Count', status: 'Completed', date: day(-3), result_date: day(-2), practitioner_name: 'Dr. Sunil Gupta', sample: null, normal_test_items: [] },
  ],

  labTestSamples: [
    { name: 'Blood', sample: 'Blood', sample_uom: 'ml' },
    { name: 'Serum', sample: 'Serum', sample_uom: 'ml' },
    { name: 'Urine', sample: 'Urine', sample_uom: 'ml' },
    { name: 'Swab', sample: 'Swab', sample_uom: 'unit' },
  ],

  medicationClasses: [
    { name: 'Oral', medication_class: 'Oral' },
    { name: 'Sublingual', medication_class: 'Sublingual' },
    { name: 'Buccal', medication_class: 'Buccal' },
    { name: 'Rectal', medication_class: 'Rectal' },
    { name: 'Nasogastric', medication_class: 'Nasogastric' },
    { name: 'Intradermal', medication_class: 'Intradermal' },
    { name: 'Topical (skin)', medication_class: 'Topical (skin)' },
    { name: 'Other', medication_class: 'Other' },
  ],

  medications: [
    { name: 'Tablet Paracetamol 500mg', generic_name: 'Paracetamol 500mg', medication_class: 'Oral', strength: 500, strength_uom: 'mg', dosage_form: 'Tablet', disabled: 0, abbr: 'PCM' },
    { name: 'Tablet Ibuprofen 400mg', generic_name: 'Ibuprofen 400mg', medication_class: 'Oral', strength: 400, strength_uom: 'mg', dosage_form: 'Tablet', disabled: 0, abbr: 'IBU' },
    { name: 'Capsule Amoxicillin 500mg', generic_name: 'Amoxicillin 500mg', medication_class: 'Oral', strength: 500, strength_uom: 'mg', dosage_form: 'Capsule', disabled: 0, abbr: 'AMX' },
    { name: 'Tablet Amlodipine 5mg', generic_name: 'Amlodipine 5mg', medication_class: 'Oral', strength: 5, strength_uom: 'mg', dosage_form: 'Tablet', disabled: 0, abbr: 'AML' },
    { name: 'Tablet Metformin 500mg', generic_name: 'Metformin 500mg', medication_class: 'Oral', strength: 500, strength_uom: 'mg', dosage_form: 'Tablet', disabled: 0, abbr: 'MET' },
    { name: 'Tablet Cetirizine 10mg', generic_name: 'Cetirizine 10mg', medication_class: 'Oral', strength: 10, strength_uom: 'mg', dosage_form: 'Tablet', disabled: 0, abbr: 'CTZ' },
  ],

  dosageForms: [
    { name: 'Tablet', dosage_form: 'Tablet' },
    { name: 'Capsule', dosage_form: 'Capsule' },
    { name: 'Syrup', dosage_form: 'Syrup' },
    { name: 'Inhaler', dosage_form: 'Inhaler' },
  ],

  sampleCollections: [
    { name: 'SC-0001', patient: 'PAT-0001', patient_name: 'Ananya Rao', sample: 'Blood', status: 'Collected', collected_time: `${day(-2)} 09:30:00`, collected_by: 'Administrator', sample_details: 'Antecubital vein' },
    { name: 'SC-0002', patient: 'PAT-0002', patient_name: 'Vikram Shah', sample: 'Blood', status: 'Pending', collected_time: null, collected_by: '', sample_details: '' },
    { name: 'SC-0003', patient: 'PAT-0003', patient_name: 'Somchai P.', sample: 'Serum', status: 'Partly Collected', collected_time: `${day(-1)} 11:15:00`, collected_by: 'Administrator', sample_details: '' },
    { name: 'SC-0004', patient: 'PAT-0006', patient_name: 'Grace Lim', sample: 'Urine', status: 'Collected', collected_time: `${day(-3)} 08:40:00`, collected_by: 'Administrator', sample_details: '' },
  ],
}
