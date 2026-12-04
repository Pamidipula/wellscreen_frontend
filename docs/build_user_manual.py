#!/usr/bin/env python3
"""Build the Health Passport staff user manual (PDF)."""

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (
    Image,
    KeepTogether,
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = "/var/www/wellscreen/docs/Health-Passport-User-Manual.pdf"
LOGO = "/var/www/wellscreen/src/assets/bps-logo.png"

BLUE = colors.HexColor("#1565c0")
BLUE_DARK = colors.HexColor("#0d47a1")
CYAN = colors.HexColor("#29b6f6")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#6b7280")
BG = colors.HexColor("#f4f9fc")
LINE = colors.HexColor("#d5dee6")
WHITE = colors.white
DANGER = colors.HexColor("#e53935")

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm


def styles():
    base = getSampleStyleSheet()
    s = {
        "cover_kicker": ParagraphStyle(
            "cover_kicker", fontName="Helvetica", fontSize=10, textColor=CYAN,
            alignment=TA_CENTER, letterSpacing=1.2, spaceAfter=6,
        ),
        "cover_title": ParagraphStyle(
            "cover_title", fontName="Helvetica-Bold", fontSize=28, textColor=WHITE,
            alignment=TA_CENTER, leading=34, spaceAfter=8,
        ),
        "cover_sub": ParagraphStyle(
            "cover_sub", fontName="Helvetica", fontSize=12, textColor=colors.HexColor("#d6e8ff"),
            alignment=TA_CENTER, leading=16,
        ),
        "h1": ParagraphStyle(
            "h1", fontName="Helvetica-Bold", fontSize=16, textColor=BLUE_DARK,
            spaceBefore=16, spaceAfter=8, leading=20,
        ),
        "h2": ParagraphStyle(
            "h2", fontName="Helvetica-Bold", fontSize=12.5, textColor=BLUE,
            spaceBefore=12, spaceAfter=6, leading=16,
        ),
        "h3": ParagraphStyle(
            "h3", fontName="Helvetica-Bold", fontSize=11, textColor=INK,
            spaceBefore=8, spaceAfter=4, leading=14,
        ),
        "body": ParagraphStyle(
            "body", fontName="Helvetica", fontSize=10, textColor=INK,
            leading=14, alignment=TA_JUSTIFY, spaceAfter=6,
        ),
        "tip": ParagraphStyle(
            "tip", fontName="Helvetica", fontSize=9.5, textColor=INK,
            leading=13, leftIndent=8, rightIndent=8, spaceBefore=2, spaceAfter=8,
        ),
        "bullet": ParagraphStyle(
            "bullet", fontName="Helvetica", fontSize=10, textColor=INK,
            leading=13.5, leftIndent=4,
        ),
        "th": ParagraphStyle(
            "th", fontName="Helvetica-Bold", fontSize=8.5, textColor=WHITE, leading=11,
        ),
        "td": ParagraphStyle(
            "td", fontName="Helvetica", fontSize=8.5, textColor=INK, leading=11,
        ),
        "td_b": ParagraphStyle(
            "td_b", fontName="Helvetica-Bold", fontSize=8.5, textColor=INK, leading=11,
        ),
        "caption": ParagraphStyle(
            "caption", fontName="Helvetica-Oblique", fontSize=8.5, textColor=MUTED,
            alignment=TA_CENTER, spaceBefore=2, spaceAfter=10,
        ),
        "toc": ParagraphStyle(
            "toc", fontName="Helvetica", fontSize=11, textColor=INK, leading=18,
        ),
        "footer": ParagraphStyle(
            "footer", fontName="Helvetica", fontSize=8, textColor=MUTED,
        ),
    }
    return s


S = styles()


def p(text, style="body"):
    return Paragraph(text, S[style])


def bullets(items):
    return ListFlowable(
        [ListItem(Paragraph(i, S["bullet"]), leftIndent=12, bulletColor=BLUE) for i in items],
        bulletType="bullet",
        start="•",
        leftIndent=16,
        bulletFontName="Helvetica",
        bulletFontSize=10,
        spaceAfter=8,
    )


def table(headers, rows, col_widths):
    head = [Paragraph(h, S["th"]) for h in headers]
    body = []
    for row in rows:
        body.append([Paragraph(c, S["td"]) for c in row])
    data = [head] + body
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BLUE),
        ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
        ("BACKGROUND", (0, 1), (-1, -1), WHITE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, BG]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE),
        ("BOX", (0, 0), (-1, -1), 0.8, BLUE),
    ]))
    return t


def callout(title, text):
    inner = [
        Paragraph(f"<b>{title}</b>", S["h3"]),
        Paragraph(text, S["tip"]),
    ]
    box = Table([[inner]], colWidths=[PAGE_W - 2 * MARGIN])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BG),
        ("BOX", (0, 0), (-1, -1), 1, CYAN),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return box


def header_footer(canvas, doc):
    canvas.saveState()
    if doc.page == 1:
        canvas.restoreState()
        return
    canvas.setFillColor(BLUE)
    canvas.rect(0, PAGE_H - 12 * mm, PAGE_W, 12 * mm, fill=1, stroke=0)
    canvas.setFillColor(WHITE)
    canvas.setFont("Helvetica-Bold", 8)
    canvas.drawString(MARGIN, PAGE_H - 7.5 * mm, "Health Passport")
    canvas.setFont("Helvetica", 8)
    canvas.drawRightString(PAGE_W - MARGIN, PAGE_H - 7.5 * mm, "User Manual")
    canvas.setFillColor(CYAN)
    canvas.rect(0, 0, PAGE_W, 10 * mm, fill=1, stroke=0)
    canvas.setFillColor(BLUE_DARK)
    canvas.setFont("Helvetica", 8)
    canvas.drawString(MARGIN, 4 * mm, "BPS Tech  ·  Confidential — for clinic staff")
    canvas.drawRightString(PAGE_W - MARGIN, 4 * mm, f"Page {doc.page}")
    canvas.restoreState()


def cover_page():
    flow = []
    # Banner table acting as cover block
    logo = Image(LOGO, width=26 * mm, height=26 * mm)
    logo.hAlign = "CENTER"
    logo_plate = Table([[logo]], colWidths=[36 * mm])
    logo_plate.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), WHITE),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("BOX", (0, 0), (-1, -1), 0, WHITE),
    ]))
    logo_plate.hAlign = "CENTER"
    inner = [
        Spacer(1, 16 * mm),
        logo_plate,
        Spacer(1, 6 * mm),
        Paragraph("BPS TECH", S["cover_kicker"]),
        Paragraph("Health Passport", S["cover_title"]),
        Paragraph("Staff User Manual", S["cover_sub"]),
        Spacer(1, 8 * mm),
        Paragraph("Screening desk · nursing · clinic coordination", S["cover_sub"]),
        Spacer(1, 16 * mm),
        Paragraph("Version 1.0  ·  August 2026", S["cover_sub"]),
        Spacer(1, 18 * mm),
    ]
    banner = Table([[inner]], colWidths=[PAGE_W - 2 * MARGIN])
    banner.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BLUE_DARK),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ("LEFTPADDING", (0, 0), (-1, -1), 16),
        ("RIGHTPADDING", (0, 0), (-1, -1), 16),
    ]))
    flow.append(banner)
    flow.append(Spacer(1, 10 * mm))
    flow.append(p(
        "This manual explains how to use <b>Health Passport</b> day to day: "
        "signing in, finding a patient, recording vitals and lab work, booking "
        "appointments, and reading the dashboard. It is written for clinic staff. "
        "It is not a technical install guide.",
    ))
    flow.append(Spacer(1, 4 * mm))
    flow.append(table(
        ["Audience", "What they use Health Passport for"],
        [
            ["Nurses / screening staff", "Record vital signs, order lab tests, collect samples"],
            ["Front desk / coordinators", "Register patients, book and check in appointments"],
            ["Clinicians / supervisors", "Review KPIs, alerts, inpatient status, procedures"],
            ["Administrators", "Confirm masters (practitioners, templates) exist in the clinic system"],
        ],
        [55 * mm, PAGE_W - 2 * MARGIN - 55 * mm],
    ))
    flow.append(PageBreak())
    return flow


def contents():
    items = [
        "1.  What Health Passport is",
        "2.  Sign in and sign out",
        "3.  The header, search, and language",
        "4.  Dashboard",
        "5.  KPIs",
        "6.  Patients",
        "7.  Appointments",
        "8.  Vital Signs",
        "9.  Lab Tests and Sample Collection",
        "10. Inpatient",
        "11. Procedures",
        "12. Masters (reference lists)",
        "13. Abnormal vital-sign thresholds",
        "14. Troubleshooting",
    ]
    flow = [
        p("Contents", "h1"),
        p(
            "Read sections 1–3 once. Use the later sections as a desk reference for "
            "the module you are working in. Section 13 lists the vital-sign flags. "
            "Section 14 is the first place to look when a save fails or a list is empty.",
        ),
        Spacer(1, 4 * mm),
    ]
    for item in items:
        flow.append(Paragraph(item, S["toc"]))
    flow.append(PageBreak())
    return flow


def chapter_what():
    return [
        p("1. What Health Passport is", "h1"),
        p(
            "Health Passport is the clinic-facing dashboard for BPS screening programmes. "
            "It sits on top of <b>the clinic health system</b>. Records you create here "
            "(patients, appointments, vital signs, lab tests, sample collections, "
            "procedures) are stored in the clinic system. If a list looks empty, the matching "
            "master or permission is usually missing in the clinic system, not in this screen.",
        ),
        p("What you can do", "h2"),
        bullets([
            "See today’s activity: patients, appointments, vitals, pending labs, inpatients.",
            "Register and update patients; open a patient to see their vitals, appointments, and labs.",
            "Book appointments and check patients in or close a visit.",
            "Record vital signs, including glucose, with out-of-range values highlighted in red.",
            "Order lab tests, enter results, and record sample collections.",
            "View inpatient admissions (read-only) and schedule clinical procedures.",
            "Switch the whole interface between English and Thai.",
        ]),
        callout(
            "Source of truth",
            "The clinic health system remains the clinical system of record. Health Passport is the "
            "screening desk. Admissions and discharges are started from Patient Encounters "
            "in the clinic system, not from this app.",
        ),
    ]


def chapter_login():
    return [
        p("2. Sign in and sign out", "h1"),
        p(
            "Open the Health Passport address your administrator gave you "
            "(for example the clinic’s Health Passport site). You should see the "
            "<b>Sign in to your dashboard</b> card.",
        ),
        p("How to sign in", "h2"),
        bullets([
            "Enter the same <b>username</b> and <b>password</b> you use for the clinic health system.",
            "Select <b>Sign In</b>.",
            "If the password is wrong you will see “Invalid username or password”. Try again, or ask an administrator to reset the user account.",
            "After a successful sign-in the dashboard loads. Your name appears at the top right.",
        ]),
        p("How to sign out", "h2"),
        bullets([
            "Select <b>Logout</b> next to your name.",
            "The next person at the shared workstation must sign in with their own account.",
        ]),
        callout(
            "Session",
            "Health Passport resumes an existing clinic session if you still have a valid "
            "login cookie. If you are sent back to the sign-in screen, your session expired "
            "or the server rejected the request — sign in again.",
        ),
    ]


def chapter_header():
    return [
        p("3. The header, search, and language", "h1"),
        p(
            "The bar at the top is always visible after you sign in. Use it before you "
            "open a module: search first, then open Patients, Appointments, or Lab Tests.",
        ),
        table(
            ["Control", "What it does"],
            [
                ["Health Passport logo / name", "Identifies the app. It does not change the page."],
                ["Find patients", "Filters the current list by patient name, ID, or (on Patients) mobile number. It also filters appointments, vitals, labs, and procedures by patient name."],
                ["TH / EN", "Switches every label on the screen to Thai or English. Your choice is remembered in this browser."],
                ["User chip + Logout", "Shows who is signed in."],
                ["Menu (phone)", "On a narrow screen, opens the module list. On a wide screen the modules stay in a row under the header."],
            ],
            [48 * mm, PAGE_W - 2 * MARGIN - 48 * mm],
        ),
        p("Modules (the row under the header)", "h2"),
        p(
            "Dashboard · KPIs · Patients · Appointments · Vital Signs · Lab Tests · "
            "Inpatient · Procedures · Masters. The active module is underlined. "
            "On a phone, open the menu first, then choose a module.",
        ),
    ]


def chapter_dashboard():
    return [
        p("4. Dashboard", "h1"),
        p(
            "The dashboard is the home screen. It answers “what is happening today?” "
            "without opening each module.",
        ),
        p("The six counters", "h2"),
        table(
            ["Counter", "Meaning"],
            [
                ["Active patients", "Patients whose status is Active."],
                ["Appointments today", "Appointments dated today."],
                ["Open encounters", "draft clinical encounters."],
                ["Vitals recorded", "Vital Signs dated today."],
                ["Pending lab tests", "Lab Tests still in Draft."],
                ["Inpatients admitted", "Inpatient Records with status Admitted."],
            ],
            [45 * mm, PAGE_W - 2 * MARGIN - 45 * mm],
        ),
        p("The three panels", "h2"),
        bullets([
            "<b>Vital Sign Alerts</b> — readings that fall outside the screening ranges (see section 13). Search by patient name. Abnormal numbers are shown in red.",
            "<b>Appointments</b> — recent bookings with status pills. Search by patient name.",
            "<b>Lab Tests</b> — recent tests with status and result date. Search by patient or test name.",
        ]),
        p(
            "These panels are a snapshot. Open the matching module for the full list, "
            "filters, and forms.",
        ),
    ]


def chapter_kpi():
    return [
        p("5. KPIs", "h1"),
        p(
            "KPIs (key performance indicators) summarise screening quality from the same "
            "records you already see in the other modules. Nothing here is a separate database.",
        ),
        p("Tiles at the top", "h2"),
        table(
            ["Tile", "How to read it"],
            [
                ["Patients registered", "Total patients, plus how many were added this month."],
                ["Screening coverage", "Share of patients who have at least one vital-signs record."],
                ["Abnormal findings", "Share of vital-sign readings that fail any threshold in section 13."],
                ["Raised blood pressure", "Share of readings with systolic ≥ 140 or diastolic ≥ 90 mmHg."],
                ["No-show rate", "Share of appointments marked No Show."],
                ["Open follow-ups", "Draft / open lab tests plus unfinished procedures."],
            ],
            [48 * mm, PAGE_W - 2 * MARGIN - 48 * mm],
        ),
        p(
            "Each tile may show <b>On track</b>, <b>Watch</b>, or <b>Needs attention</b>. "
            "That band is a prompt for the supervisor, not a diagnosis.",
        ),
        p("Charts", "h2"),
        bullets([
            "Screening volume — appointments per day around today.",
            "Appointment outcomes — attended versus other statuses.",
            "Vital sign findings — counts of high BP, abnormal pulse, abnormal respiratory rate, abnormal glucose, fever.",
            "BMI distribution, age distribution, gender split, practitioner workload.",
        ]),
        p(
            "Every chart has a <b>Table</b> toggle so you can read the numbers without colour "
            "or hover. Use Table when you print or when you need an exact count.",
        ),
    ]


def chapter_patients():
    return [
        p("6. Patients", "h1"),
        p(
            "This is the register. Use it at the start of a visit: find the person, or "
            "create them if they are new.",
        ),
        p("Find a patient", "h2"),
        bullets([
            "Type part of the name, patient ID, or mobile number in <b>Find patients</b> at the top of the screen.",
            "Use the status filter: All Status, Active, or Disabled.",
            "Select a row to open the patient record.",
        ]),
        p("Register a patient", "h2"),
        bullets([
            "Select <b>+ New Patient</b>.",
            "Fill <b>First name</b> (required) and last name, gender, date of birth, mobile, email, blood group, and status.",
            "Select <b>Create Patient</b>.",
            "The new ID is assigned by the system (for example PAT-0007).",
        ]),
        p("Edit a patient", "h2"),
        bullets([
            "Open the patient, then select <b>Edit</b>.",
            "Change the fields and select <b>Save Changes</b>.",
            "Use <b>← Back</b> to return to the list.",
        ]),
        p("What you see on the patient record", "h2"),
        p(
            "Identity (ID, gender, date of birth / age, blood group, mobile, email, status), "
            "then three lists: <b>Vital Signs</b>, <b>Appointments</b>, and <b>Lab Tests</b> "
            "for that person only.",
        ),
        callout(
            "Disabled patients",
            "Set status to Disabled when the person should no longer appear as an active "
            "screening case. They remain searchable if you choose All Status.",
        ),
    ]


def chapter_appointments():
    return [
        p("7. Appointments", "h1"),
        p("Bookings and the visit desk live here.", "body"),
        p("List and filters", "h2"),
        bullets([
            "Filter by status (Scheduled, Open, Checked In, Closed, Completed, Cancelled, No Show).",
            "Header search matches the patient name.",
            "Select a row to open the appointment.",
        ]),
        p("Book an appointment", "h2"),
        bullets([
            "Select <b>+ Book Appointment</b>.",
            "Choose patient, appointment type, and practitioner (all required).",
            "Choosing a type fills the default duration automatically; you can still change the minutes.",
            "Set date and time, then select <b>Book Appointment</b>.",
        ]),
        p("During the visit", "h2"),
        p(
            "Open the appointment. Depending on the current status you can:",
        ),
        bullets([
            "<b>Check In</b> — the patient has arrived.",
            "<b>Close Visit</b> — the encounter for this booking is finished.",
            "<b>Cancel Appointment</b> — the visit will not happen.",
        ]),
        callout(
            "If the form warns that masters are empty",
            "The clinic system must contain at least one Appointment Type and one Healthcare Practitioner. "
            "Create those in the clinic system (or confirm they appear under Masters) before booking.",
        ),
    ]


def chapter_vitals():
    return [
        p("8. Vital Signs", "h1"),
        p(
            "Use this module at the screening station. Out-of-range values are shown in "
            "<font color='#e53935'><b>red</b></font> on the list and on the dashboard alerts.",
        ),
        p("List", "h2"),
        bullets([
            "Filter <b>All Readings</b> or <b>Abnormal Only</b>.",
            "Search by patient name in the header.",
            "Columns: date, time, patient, temperature, pulse, respiratory rate, blood pressure, glucose, height, weight.",
        ]),
        p("Record vitals", "h2"),
        bullets([
            "Select <b>+ Record Vitals</b>.",
            "Choose the patient (required) and confirm date and time.",
            "Enter any combination of measurements. Empty fields are not sent, so you can record only BP and glucose if that is the station.",
            "Select <b>Save Vitals</b>.",
        ]),
        table(
            ["Field", "Unit", "Typical entry"],
            [
                ["Temperature", "°C", "36.5 – 37.5"],
                ["Pulse", "beats / min", "60 – 99"],
                ["Respiratory rate", "/ min", "12 – 20"],
                ["BP systolic / diastolic", "mmHg", "e.g. 118 and 76"],
                ["Glucose", "mg/dL", "capillary / random screening value"],
                ["Height", "metres", "e.g. 1.65"],
                ["Weight", "kg", "e.g. 62"],
            ],
            [50 * mm, 32 * mm, PAGE_W - 2 * MARGIN - 82 * mm],
        ),
        Spacer(1, 4 * mm),
        p(
            "Height must be in <b>metres</b> (1.65, not 165). Weight is in kilograms. "
            "Together they feed the BMI chart on KPIs.",
        ),
        callout(
            "Glucose",
            "Glucose is stored on the vital signs record (custom field). "
            "Values below 70 or at/above 140 mg/dL are treated as abnormal for screening.",
        ),
    ]


def chapter_labs():
    return [
        p("9. Lab Tests and Sample Collection", "h1"),
        p(
            "Open <b>Lab Tests</b> in the module row. Two tabs sit under the title: "
            "<b>Lab Tests</b> (orders and results) and <b>Sample Collection</b> (what was drawn).",
        ),
        p("Order a lab test", "h2"),
        bullets([
            "Stay on the Lab Tests tab and select <b>+ New Lab Test</b>.",
            "Choose patient and test template (required). Requesting practitioner, date, and time are optional extras.",
            "Select <b>Create Lab Test</b>. The new row appears as Draft.",
        ]),
        p("Enter results", "h2"),
        bullets([
            "Select the row to open the lab test.",
            "If the template created parameters, type each result and unit stays as set by the template.",
            "Select <b>Save Results</b>.",
            "Statuses you will see: Draft, Completed, Approved, Rejected, Cancelled. Status is controlled by the clinic workflow; you do not pick it on create.",
        ]),
        p("Record a sample collection", "h2"),
        bullets([
            "Switch to the <b>Sample Collection</b> tab.",
            "Select <b>+ New Sample</b>.",
            "Choose the patient (required). Optionally choose the sample type (Blood, Serum, Urine, …), collected date/time, and collection details.",
            "Select <b>Create Sample Collection</b>.",
            "Statuses: Pending, Partly Collected, Collected.",
        ]),
        callout(
            "Templates and sample types",
            "Lab Test Template and Lab Test Sample must exist in the clinic system first. If either "
            "list is empty, the form tells you so. Create them under Healthcare in the clinic system, "
            "or confirm they appear in Masters → Lab Test Templates.",
        ),
    ]


def chapter_inpatient():
    return [
        p("10. Inpatient", "h1"),
        p(
            "This module is a <b>read-only</b> view of inpatient records. You cannot "
            "admit or discharge a patient from Health Passport.",
        ),
        bullets([
            "Filter by Admission Scheduled, Admitted, Discharge Scheduled, or Discharged.",
            "Select a row to see scheduled date, admitted/discharged times, practitioner, department, and company.",
            "To admit or discharge, use a clinical encounter in the clinic system.",
        ]),
    ]


def chapter_procedures():
    return [
        p("11. Procedures", "h1"),
        p("Clinical procedures scheduled against a patient (for example dressing, echo, nebulization).", "body"),
        bullets([
            "Filter by Draft, Pending, In Progress, Completed, or Cancelled.",
            "Select <b>+ New Procedure</b>, choose patient and procedure template (required), optionally a practitioner and start date.",
            "Select a row to see the full record.",
        ]),
        callout(
            "Templates required",
            "A Clinical Procedure Template must exist in the clinic system before you can schedule a procedure. "
            "The form warns you if the template list is empty.",
        ),
    ]


def chapter_masters():
    return [
        p("12. Masters (reference lists)", "h1"),
        p(
            "Masters are read-only look-ups. Use them to check that the clinic system has the people "
            "and catalogues the forms need. You do not create masters in Health Passport.",
        ),
        table(
            ["Tab", "What it lists"],
            [
                ["Practitioners", "Healthcare Practitioner — name, department, mobile, status"],
                ["Departments", "Medical Department"],
                ["Appointment Types", "Type and default duration in minutes"],
                ["Lab Test Templates", "Test name, code, group"],
                ["Service Units", "Wards, rooms, occupancy"],
            ],
            [45 * mm, PAGE_W - 2 * MARGIN - 45 * mm],
        ),
        Spacer(1, 4 * mm),
        p("Header search filters every column of the open tab.", "body"),
    ]


def chapter_thresholds():
    return [
        p("13. Abnormal vital-sign thresholds", "h1"),
        p(
            "These ranges are used for red highlighting, the Abnormal Only filter, "
            "dashboard alerts, and KPI “abnormal findings”. They are screening flags, "
            "not a diagnosis.",
        ),
        table(
            ["Measure", "Flagged as abnormal when"],
            [
                ["Temperature", "≥ 38.0 °C"],
                ["Pulse", "≥ 100 or ≤ 50 beats / min"],
                ["Respiratory rate", "≥ 22 / min"],
                ["Blood pressure", "Systolic ≥ 140 mmHg or diastolic ≥ 90 mmHg"],
                ["Glucose (random / screening)", "&lt; 70 mg/dL or ≥ 140 mg/dL"],
            ],
            [55 * mm, PAGE_W - 2 * MARGIN - 55 * mm],
        ),
        Spacer(1, 4 * mm),
        p(
            "BMI on the KPI page uses height (m) and weight (kg): underweight &lt; 18.5, "
            "normal 18.5–24.9, overweight 25–29.9, obese ≥ 30. Heights entered as centimetres "
            "(for example 165) are treated as centimetres automatically.",
        ),
    ]


def chapter_trouble():
    return [
        p("14. Troubleshooting", "h1"),
        table(
            ["What you see", "What to do"],
            [
                ["Sign-in rejected", "Use the clinic username and password. Ask an admin to confirm the user is enabled and has Healthcare roles (Physician, Nursing User, Laboratory User as needed)."],
                ["Yellow “Demo data” banner", "The app is not connected to the clinic system. Staff should not record real visits until an administrator connects the server."],
                ["“Invalid Request” on Save", "Sign out, hard-refresh the browser (Ctrl+Shift+R), sign in again, then save. This refreshes the security token used for create/update."],
                ["Empty appointment / procedure / lab form lists", "Create the missing master in the clinic system (Appointment Type, Practitioner, Procedure Template, Lab Test Template, or Lab Test Sample). Check Masters."],
                ["Glucose missing after save", "The list still shows other vitals. Ask an administrator to confirm the Vital Signs custom field (glucose) exists in the clinic system."],
                ["Cannot admit a patient here", "Expected. Use a clinical encounter in the clinic system for admission and discharge."],
                ["Sent back to sign-in while working", "The session expired. Sign in again. Unsaved form data is lost — finish Save before stepping away."],
                ["Phone layout looks stacked", "Open the menu button to switch modules. Tables scroll sideways when there are many columns."],
            ],
            [48 * mm, PAGE_W - 2 * MARGIN - 48 * mm],
        ),
        Spacer(1, 6 * mm),
        p("Good practice at the desk", "h2"),
        bullets([
            "Search before you create a patient — avoid duplicate IDs.",
            "Record vitals against the correct patient and today’s date.",
            "Check the patient in when they arrive; close the visit when the encounter ends.",
            "Order the lab test, then record the sample collection when blood or urine is taken.",
            "Sign out at the end of the shift.",
        ]),
        Spacer(1, 8 * mm),
        p(
            "© BPS Tech  ·  Health Passport User Manual v1.0  ·  August 2026. "
            "For configuration and server setup, see the project README (technical).",
            "caption",
        ),
    ]


def build():
    doc = SimpleDocTemplate(
        OUT,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=18 * mm,
        bottomMargin=16 * mm,
        title="Health Passport User Manual",
        author="BPS Tech",
        subject="Staff user manual for the Health Passport screening dashboard",
    )
    story = []
    story += cover_page()
    story += contents()
    story += chapter_what()
    story += chapter_login()
    story += chapter_header()
    story += chapter_dashboard()
    story += chapter_kpi()
    story += chapter_patients()
    story += chapter_appointments()
    story += chapter_vitals()
    story += chapter_labs()
    story += chapter_inpatient()
    story += chapter_procedures()
    story += chapter_masters()
    story += chapter_thresholds()
    story += chapter_trouble()
    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    print("Wrote", OUT)


if __name__ == "__main__":
    build()
