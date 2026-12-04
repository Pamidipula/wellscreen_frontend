#!/usr/bin/env python3
"""Build the Thai Health Passport staff user manual (PDF)."""

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.platypus import (
    Image,
    ListFlowable,
    ListItem,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = "/var/www/wellscreen/docs/Health-Passport-User-Manual-TH.pdf"
LOGO = "/var/www/wellscreen/src/assets/bps-logo.png"
FONT_DIR = "/usr/share/fonts/truetype/tlwg"

pdfmetrics.registerFont(TTFont("Waree", f"{FONT_DIR}/Waree.ttf"))
pdfmetrics.registerFont(TTFont("Waree-Bold", f"{FONT_DIR}/Waree-Bold.ttf"))
pdfmetrics.registerFont(TTFont("Waree-Oblique", f"{FONT_DIR}/Waree-Oblique.ttf"))
pdfmetrics.registerFont(TTFont("Waree-BoldOblique", f"{FONT_DIR}/Waree-BoldOblique.ttf"))
registerFontFamily(
    "Waree",
    normal="Waree",
    bold="Waree-Bold",
    italic="Waree-Oblique",
    boldItalic="Waree-BoldOblique",
)

BLUE = colors.HexColor("#1565c0")
BLUE_DARK = colors.HexColor("#0d47a1")
CYAN = colors.HexColor("#29b6f6")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#6b7280")
BG = colors.HexColor("#f4f9fc")
LINE = colors.HexColor("#d5dee6")
WHITE = colors.white

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm


def styles():
    return {
        "cover_kicker": ParagraphStyle(
            "cover_kicker", fontName="Waree", fontSize=10, textColor=CYAN,
            alignment=TA_CENTER, spaceAfter=6, leading=14,
        ),
        "cover_title": ParagraphStyle(
            "cover_title", fontName="Waree-Bold", fontSize=26, textColor=WHITE,
            alignment=TA_CENTER, leading=32, spaceAfter=8,
        ),
        "cover_sub": ParagraphStyle(
            "cover_sub", fontName="Waree", fontSize=12, textColor=colors.HexColor("#d6e8ff"),
            alignment=TA_CENTER, leading=18,
        ),
        "h1": ParagraphStyle(
            "h1", fontName="Waree-Bold", fontSize=15, textColor=BLUE_DARK,
            spaceBefore=16, spaceAfter=8, leading=22,
        ),
        "h2": ParagraphStyle(
            "h2", fontName="Waree-Bold", fontSize=12, textColor=BLUE,
            spaceBefore=12, spaceAfter=6, leading=18,
        ),
        "h3": ParagraphStyle(
            "h3", fontName="Waree-Bold", fontSize=11, textColor=INK,
            spaceBefore=8, spaceAfter=4, leading=16,
        ),
        "body": ParagraphStyle(
            "body", fontName="Waree", fontSize=10.5, textColor=INK,
            leading=17, alignment=TA_LEFT, spaceAfter=6,
        ),
        "tip": ParagraphStyle(
            "tip", fontName="Waree", fontSize=10, textColor=INK,
            leading=16, leftIndent=8, rightIndent=8, spaceBefore=2, spaceAfter=8,
        ),
        "bullet": ParagraphStyle(
            "bullet", fontName="Waree", fontSize=10.5, textColor=INK,
            leading=16.5, leftIndent=4,
        ),
        "th": ParagraphStyle(
            "th", fontName="Waree-Bold", fontSize=9, textColor=WHITE, leading=14,
        ),
        "td": ParagraphStyle(
            "td", fontName="Waree", fontSize=9, textColor=INK, leading=14,
        ),
        "caption": ParagraphStyle(
            "caption", fontName="Waree-Oblique", fontSize=9, textColor=MUTED,
            alignment=TA_CENTER, spaceBefore=2, spaceAfter=10, leading=14,
        ),
        "toc": ParagraphStyle(
            "toc", fontName="Waree", fontSize=11.5, textColor=INK, leading=20,
        ),
    }


S = styles()


def p(text, style="body"):
    return Paragraph(text, S[style])


def bullets(items):
    return ListFlowable(
        [ListItem(Paragraph(i, S["bullet"]), leftIndent=12, bulletColor=BLUE) for i in items],
        bulletType="bullet",
        start="•",
        leftIndent=16,
        bulletFontName="Waree",
        bulletFontSize=10,
        spaceAfter=8,
    )


def table(headers, rows, col_widths):
    head = [Paragraph(h, S["th"]) for h in headers]
    body = [[Paragraph(c, S["td"]) for c in row] for row in rows]
    t = Table([head] + body, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BLUE),
        ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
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
    canvas.setFont("Waree-Bold", 8)
    canvas.drawString(MARGIN, PAGE_H - 8 * mm, "Health Passport")
    canvas.setFont("Waree", 8)
    canvas.drawRightString(PAGE_W - MARGIN, PAGE_H - 8 * mm, "คู่มือการใช้งาน")
    canvas.setFillColor(CYAN)
    canvas.rect(0, 0, PAGE_W, 10 * mm, fill=1, stroke=0)
    canvas.setFillColor(BLUE_DARK)
    canvas.setFont("Waree", 8)
    canvas.drawString(MARGIN, 3.5 * mm, "BPS Tech  ·  สำหรับเจ้าหน้าที่คลินิก")
    canvas.drawRightString(PAGE_W - MARGIN, 3.5 * mm, f"หน้า {doc.page}")
    canvas.restoreState()


def cover_page():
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
    ]))
    logo_plate.hAlign = "CENTER"
    inner = [
        Spacer(1, 14 * mm),
        logo_plate,
        Spacer(1, 6 * mm),
        Paragraph("BPS TECH", S["cover_kicker"]),
        Paragraph("Health Passport", S["cover_title"]),
        Paragraph("คู่มือการใช้งานสำหรับเจ้าหน้าที่", S["cover_sub"]),
        Spacer(1, 8 * mm),
        Paragraph("จุดคัดกรอง · พยาบาล · ประสานงานคลินิก", S["cover_sub"]),
        Spacer(1, 14 * mm),
        Paragraph("ฉบับ 1.0  ·  สิงหาคม 2569", S["cover_sub"]),
        Spacer(1, 16 * mm),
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
    return [
        banner,
        Spacer(1, 10 * mm),
        p(
            "คู่มือนี้ใช้กับงานประจำวันบน <b>Health Passport</b> (พาสปอร์ตสุขภาพ): "
            "เข้าสู่ระบบ ค้นหาผู้ป่วย บันทึกสัญญาณชีพและงานแล็บ จองนัดหมาย "
            "และอ่านแดชบอร์ด เขียนสำหรับเจ้าหน้าที่คลินิก ไม่ใช่คู่มือติดตั้งระบบ",
        ),
        Spacer(1, 4 * mm),
        table(
            ["ผู้ใช้", "ใช้ Health Passport เพื่อ"],
            [
                ["พยาบาล / จุดคัดกรอง", "บันทึกสัญญาณชีพ สั่งตรวจแล็บ เก็บตัวอย่าง"],
                ["เคาน์เตอร์ / ประสานงาน", "ลงทะเบียนผู้ป่วย จองนัดและเช็คอิน"],
                ["แพทย์ / หัวหน้างาน", "ดูตัวชี้วัด การแจ้งเตือน ผู้ป่วยใน หัตถการ"],
                ["ผู้ดูแลระบบ", "ตรวจว่าข้อมูลหลัก (แพทย์ แม่แบบ) มีในระบบคลินิก"],
            ],
            [52 * mm, PAGE_W - 2 * MARGIN - 52 * mm],
        ),
        PageBreak(),
    ]


def contents():
    items = [
        "1.  Health Passport คืออะไร",
        "2.  เข้าสู่ระบบและออกจากระบบ",
        "3.  ส่วนหัว ค้นหา และภาษา",
        "4.  แดชบอร์ด",
        "5.  ตัวชี้วัด (KPIs)",
        "6.  ผู้ป่วย",
        "7.  นัดหมาย",
        "8.  สัญญาณชีพ",
        "9.  การตรวจแล็บและการเก็บตัวอย่าง",
        "10. ผู้ป่วยใน",
        "11. หัตถการ",
        "12. ข้อมูลหลัก",
        "13. เกณฑ์สัญญาณชีพผิดปกติ",
        "14. แก้ปัญหาเบื้องต้น",
    ]
    flow = [
        p("สารบัญ", "h1"),
        p(
            "อ่านหัวข้อ 1–3 ครั้งแรก หัวข้อถัดไปใช้เป็นคู่มือหน้างานตามโมดูลที่กำลังทำ "
            "หัวข้อ 13 คือเกณฑ์ที่ระบบทำเครื่องหมายสีแดง หัวข้อ 14 ดูเมื่อบันทึกไม่สำเร็จหรือรายการว่าง",
        ),
        Spacer(1, 4 * mm),
    ]
    for item in items:
        flow.append(Paragraph(item, S["toc"]))
    flow.append(PageBreak())
    return flow


def chapters():
    w = PAGE_W - 2 * MARGIN
    flow = []

    flow += [
        p("1. Health Passport คืออะไร", "h1"),
        p(
            "Health Passport คือแดชบอร์ดสำหรับโปรแกรมคัดกรองของ BPS ทำงานบน "
            "<b>ระบบสุขภาพของคลินิก</b> ข้อมูลที่สร้างที่นี่ (ผู้ป่วย นัดหมาย สัญญาณชีพ "
            "ผลแล็บ การเก็บตัวอย่าง หัตถการ) ถูกเก็บในระบบคลินิก หากรายการว่าง "
            "มักขาดข้อมูลหลักหรือสิทธิ์ในระบบคลินิก ไม่ใช่ที่หน้าจอนี้",
        ),
        p("ทำอะไรได้บ้าง", "h2"),
        bullets([
            "ดูสรุปวันนี้: ผู้ป่วย นัดหมาย สัญญาณชีพ แล็บค้าง ผู้ป่วยใน",
            "ลงทะเบียนและแก้ไขผู้ป่วย เปิดแฟ้มเพื่อดูสัญญาณชีพ นัดหมาย และผลแล็บ",
            "จองนัด เช็คอิน หรือปิดการเยี่ยม",
            "บันทึกสัญญาณชีพ รวมน้ำตาลในเลือด ค่าที่นอกเกณฑ์จะเป็นสีแดง",
            "สั่งตรวจแล็บ บันทึกผล และบันทึกการเก็บตัวอย่าง",
            "ดูประวัติผู้ป่วยใน (ดูอย่างเดียว) และกำหนดหัตถการ",
            "สลับภาษาทั้งหน้าจอระหว่างไทย (ไทย) และอังกฤษ (EN)",
        ]),
        callout(
            "ระบบต้นทาง",
            "ระบบสุขภาพของคลินิกยังเป็นระบบเวชระเบียนหลัก Health Passport คือโต๊ะคัดกรอง "
            "การรับเข้าและจำหน่ายผู้ป่วยทำผ่าน Patient Encounter ในระบบคลินิก ไม่ใช่แอปนี้",
        ),
    ]

    flow += [
        p("2. เข้าสู่ระบบและออกจากระบบ", "h1"),
        p(
            "เปิดที่อยู่ Health Passport ที่ผู้ดูแลระบบแจ้งไว้ จะเห็นการ์ด "
            "<b>เข้าสู่ระบบแดชบอร์ด</b>",
        ),
        p("วิธีเข้าสู่ระบบ", "h2"),
        bullets([
            "กรอก <b>ชื่อผู้ใช้</b> และ <b>รหัสผ่าน</b> ชุดเดียวกับ ระบบสุขภาพของคลินิก",
            "กด <b>เข้าสู่ระบบ</b>",
            "ถ้าผิดจะขึ้น “Invalid username or password” ลองใหม่ หรือให้ผู้ดูแลรีเซ็ตผู้ใช้ในระบบคลินิก",
            "เมื่อสำเร็จ แดชบอร์ดจะโหลด และชื่อของคุณอยู่มุมขวาบน",
        ]),
        p("วิธีออกจากระบบ", "h2"),
        bullets([
            "กด <b>ออกจากระบบ</b> ข้างชื่อ",
            "คนถัดไปที่เครื่องเดียวกันต้องเข้าด้วยบัญชีของตนเอง",
        ]),
        callout(
            "เซสชัน",
            "หากยังมีคุกกี้เข้าสู่ระบบของคลินิก ค้างอยู่ ระบบจะเข้าต่อให้อัตโนมัติ "
            "ถ้าถูกส่งกลับไปหน้าเข้าสู่ระบบ แสดงว่าเซสชันหมดอายุ — เข้าใหม่",
        ),
    ]

    flow += [
        p("3. ส่วนหัว ค้นหา และภาษา", "h1"),
        p(
            "แถบด้านบนอยู่ตลอดหลังเข้าสู่ระบบ ใช้ค้นหาก่อนเปิดโมดูล "
            "แล้วค่อยไปที่ ผู้ป่วย นัดหมาย หรือ การตรวจแล็บ",
        ),
        table(
            ["รายการ", "ทำอะไร"],
            [
                ["โลโก้ / ชื่อ Health Passport", "บอกชื่อแอป ไม่เปลี่ยนหน้า"],
                ["ค้นหาผู้ป่วย", "กรองรายการตามชื่อ รหัส หรือ (หน้าผู้ป่วย) เบอร์มือถือ กรองนัด สัญญาณชีพ แล็บ และหัตถการตามชื่อผู้ป่วยด้วย"],
                ["ไทย / EN", "สลับป้ายทุกหน้าเป็นไทยหรืออังกฤษ เบราว์เซอร์นี้จำค่าไว้"],
                ["ชื่อผู้ใช้ + ออกจากระบบ", "แสดงว่าใครกำลังเข้าใช้"],
                ["เมนู (มือถือ)", "หน้าจอแคบ: เปิดรายการโมดูล หน้าจอกว้าง: โมดูลเรียงเป็นแถวใต้ส่วนหัว"],
            ],
            [52 * mm, w - 52 * mm],
        ),
        p("โมดูล (แถวใต้ส่วนหัว)", "h2"),
        p(
            "แดชบอร์ด · ตัวชี้วัด · ผู้ป่วย · นัดหมาย · สัญญาณชีพ · การตรวจแล็บ · "
            "ผู้ป่วยใน · หัตถการ · ข้อมูลหลัก โมดูลที่เปิดอยู่จะมีเส้นใต้ "
            "บนมือถือให้เปิดเมนูก่อน แล้วเลือกโมดูล",
        ),
    ]

    flow += [
        p("4. แดชบอร์ด", "h1"),
        p("หน้าแรก ตอบว่า “วันนี้เกิดอะไร” โดยไม่ต้องเปิดทีละโมดูล", "body"),
        p("ตัวเลขทั้งหก", "h2"),
        table(
            ["ตัวนับ", "ความหมาย"],
            [
                ["ผู้ป่วยที่ใช้งาน", "ผู้ป่วยสถานะ Active"],
                ["นัดหมายวันนี้", "นัดที่มีวันที่เป็นวันนี้"],
                ["การตรวจที่เปิดอยู่", "Patient Encounter ที่ยังเป็นฉบับร่างในระบบคลินิก"],
                ["บันทึกสัญญาณชีพ", "สัญญาณชีพที่มีวันที่เป็นวันนี้"],
                ["แล็บที่รอดำเนินการ", "ใบตรวจแล็บสถานะ Draft"],
                ["ผู้ป่วยในปัจจุบัน", "ประวัติผู้ป่วยในสถานะ Admitted"],
            ],
            [48 * mm, w - 48 * mm],
        ),
        p("สามแผงด้านล่าง", "h2"),
        bullets([
            "<b>การแจ้งเตือนสัญญาณชีพ</b> — ค่านอกเกณฑ์คัดกรอง (ดูหัวข้อ 13) ค้นหาตามชื่อ ผู้ป่วย ค่าผิดปกติเป็นสีแดง",
            "<b>นัดหมาย</b> — นัดล่าสุดพร้อมสถานะ ค้นหาตามชื่อผู้ป่วย",
            "<b>การตรวจแล็บ</b> — ผลล่าสุดพร้อมสถานะและวันที่ผล ค้นหาตามชื่อผู้ป่วยหรือชื่อการตรวจ",
        ]),
        p("แผงเหล่านี้เป็นภาพรวม เปิดโมดูลนั้นเพื่อดูรายการเต็ม ตัวกรอง และฟอร์ม", "body"),
    ]

    flow += [
        p("5. ตัวชี้วัด (KPIs)", "h1"),
        p(
            "ตัวชี้วัดสรุปคุณภาพการคัดกรองจากข้อมูลชุดเดียวกับโมดูลอื่น "
            "ไม่ใช่ฐานข้อมูลแยก",
        ),
        p("ช่องด้านบน", "h2"),
        table(
            ["ช่อง", "อ่านอย่างไร"],
            [
                ["ผู้ป่วยที่ลงทะเบียน", "จำนวนผู้ป่วยทั้งหมด และรายใหม่เดือนนี้"],
                ["ความครอบคลุมการคัดกรอง", "สัดส่วนผู้ป่วยที่มีบันทึกสัญญาณชีพออย่างน้อยหนึ่งครั้ง"],
                ["ผลตรวจผิดปกติ", "สัดส่วนบันทึกสัญญาณชีพที่ผิดเกณฑ์ในหัวข้อ 13"],
                ["ความดันโลหิตสูง", "สัดส่วนค่าตัวบน ≥ 140 หรือตัวล่าง ≥ 90 มม.ปรอท"],
                ["อัตราไม่มาตามนัด", "สัดส่วนนัดสถานะ No Show"],
                ["รายการติดตามค้าง", "แล็บฉบับร่าง/เปิดอยู่ และหัตถการที่ยังไม่เสร็จ"],
            ],
            [50 * mm, w - 50 * mm],
        ),
        p(
            "แต่ละช่องอาจแสดง <b>อยู่ในเกณฑ์</b> <b>ต้องเฝ้าระวัง</b> หรือ <b>ต้องแก้ไขด่วน</b> "
            "เป็นสัญญาณให้หัวหน้างาน ไม่ใช่การวินิจฉัย",
        ),
        p("กราฟ", "h2"),
        bullets([
            "ปริมาณการคัดกรอง — นัดต่อวันในช่วงรอบวันนี้",
            "ผลลัพธ์การนัดหมาย — มาตามนัดเทียบสถานะอื่น",
            "ผลตรวจสัญญาณชีพ — ความดันสูง ชีพจรผิดปกติ อัตราหายใจผิดปกติ น้ำตาลผิดปกติ มีไข้",
            "ดัชนีมวลกาย อายุ เพศ และภาระงานแพทย์",
        ]),
        p(
            "ทุกกราฟมีปุ่ม <b>ตาราง</b> เพื่ออ่านตัวเลขโดยไม่พึ่งสีหรือเมาส์ "
            "ใช้ตารางเมื่อพิมพ์หรือต้องการจำนวนที่แน่นอน",
        ),
    ]

    flow += [
        p("6. ผู้ป่วย", "h1"),
        p("ทะเบียนผู้ป่วย ใช้ต้นคิว: ค้นหาก่อน ถ้ายังไม่มีให้สร้างใหม่", "body"),
        p("ค้นหาผู้ป่วย", "h2"),
        bullets([
            "พิมพ์บางส่วนของชื่อ รหัสผู้ป่วย หรือเบอร์มือถือใน <b>ค้นหาผู้ป่วย</b> ด้านบน",
            "กรองสถานะ: ทั้งหมด / Active / Disabled",
            "คลิกแถวเพื่อเปิดแฟ้มผู้ป่วย",
        ]),
        p("ลงทะเบียนผู้ป่วย", "h2"),
        bullets([
            "กด <b>+ ผู้ป่วยใหม่</b>",
            "กรอก <b>ชื่อจริง</b> (จำเป็น) นามสกุล เพศ วันเกิด มือถือ อีเมล กรุ๊ปเลือด และสถานะ",
            "กด <b>สร้างผู้ป่วย</b>",
            "รหัสใหม่กำหนดโดยระบบ (เช่น PAT-0007)",
        ]),
        p("แก้ไขผู้ป่วย", "h2"),
        bullets([
            "เปิดแฟ้มแล้วกด <b>แก้ไข</b>",
            "แก้แล้วกด <b>บันทึกการแก้ไข</b>",
            "กด <b>← กลับ</b> เพื่อกลับไปรายการ",
        ]),
        p("ในแฟ้มผู้ป่วยมีอะไร", "h2"),
        p(
            "ข้อมูลตัวตน (รหัส เพศ วันเกิด/อายุ กรุ๊ปเลือด มือถือ อีเมล สถานะ) "
            "แล้วมีสามรายการของคนนั้น: <b>สัญญาณชีพ</b> <b>นัดหมาย</b> และ <b>การตรวจแล็บ</b>",
        ),
        callout(
            "ผู้ป่วยที่ Disabled",
            "ตั้งสถานะ Disabled เมื่อไม่ควรนับเป็นเคสคัดกรองที่ใช้งาน "
            "ยังค้นเจอได้ถ้าเลือกดูทั้งหมด",
        ),
    ]

    flow += [
        p("7. นัดหมาย", "h1"),
        p("ใช้จองคิวและโต๊ะรับผู้ป่วย", "body"),
        p("รายการและตัวกรอง", "h2"),
        bullets([
            "กรองสถานะ (Scheduled, Open, Checked In, Closed, Completed, Cancelled, No Show)",
            "ช่องค้นหาด้านบนกรองตามชื่อผู้ป่วย",
            "คลิกแถวเพื่อเปิดนัด",
        ]),
        p("จองนัด", "h2"),
        bullets([
            "กด <b>+ จองนัดหมาย</b>",
            "เลือกผู้ป่วย ประเภทนัด และแพทย์ (จำเป็นทั้งสาม)",
            "เมื่อเลือกประเภท ระบบใส่ระยะเวลาเริ่มต้นให้ ยังแก้จำนวนนาทีได้",
            "ตั้งวันที่และเวลา แล้วกด <b>จองนัดหมาย</b>",
        ]),
        p("ระหว่างมาตามนัด", "h2"),
        p("เปิดนัด ตามสถานะปัจจุบัน อาจกดได้ดังนี้", "body"),
        bullets([
            "<b>เช็คอิน</b> — ผู้ป่วยมาถึงแล้ว",
            "<b>ปิดการเยี่ยม</b> — จบการตรวจของนัดนี้",
            "<b>ยกเลิกนัดหมาย</b> — จะไม่มีการมาตรวจ",
        ]),
        callout(
            "ถ้าฟอร์มเตือนว่าข้อมูลหลักว่าง",
            "ในระบบคลินิกต้องมีประเภทนัดหมายและแพทย์อย่างน้อยอย่างละหนึ่งรายการ "
            "สร้างในระบบคลินิก (หรือดูที่ ข้อมูลหลัก) ก่อนจอง",
        ),
    ]

    flow += [
        p("8. สัญญาณชีพ", "h1"),
        p(
            "ใช้ที่จุดคัดกรอง ค่านอกเกณฑ์แสดงเป็น "
            "<font color='#e53935'><b>สีแดง</b></font> ทั้งในรายการและการแจ้งเตือนบนแดชบอร์ด",
        ),
        p("รายการ", "h2"),
        bullets([
            "กรอง <b>ทั้งหมด</b> หรือ <b>เฉพาะผิดปกติ</b>",
            "ค้นหาตามชื่อผู้ป่วยด้านบน",
            "คอลัมน์: วันที่ เวลา ผู้ป่วย อุณหภูมิ ชีพจร อัตราหายใจ ความดัน น้ำตาล ส่วนสูง น้ำหนัก",
        ]),
        p("บันทึกสัญญาณชีพ", "h2"),
        bullets([
            "กด <b>+ บันทึกสัญญาณชีพ</b>",
            "เลือกผู้ป่วย (จำเป็น) ตรวจวันที่และเวลา",
            "กรอกค่าที่วัดได้ ไม่ต้องกรอกครบ ช่องว่างจะไม่ถูกส่ง เช่น วัดเฉพาะความดันกับน้ำตาลได้",
            "กด <b>บันทึก</b>",
        ]),
        table(
            ["รายการ", "หน่วย", "ค่าที่พบบ่อย"],
            [
                ["อุณหภูมิ", "°C", "36.5 – 37.5"],
                ["ชีพจร", "ครั้ง/นาที", "60 – 99"],
                ["อัตราหายใจ", "/นาที", "12 – 20"],
                ["ความดันตัวบน / ตัวล่าง", "mmHg", "เช่น 118 และ 76"],
                ["น้ำตาลในเลือด", "mg/dL", "ค่าคัดกรองปลายนิ้ว / สุ่ม"],
                ["ส่วนสูง", "เมตร", "เช่น 1.65"],
                ["น้ำหนัก", "กก.", "เช่น 62"],
            ],
            [48 * mm, 32 * mm, w - 80 * mm],
        ),
        Spacer(1, 4 * mm),
        p(
            "ส่วนสูงต้องเป็น <b>เมตร</b> (1.65 ไม่ใช่ 165) น้ำหนักเป็นกิโลกรัม "
            "ใช้คู่กันในกราฟดัชนีมวลกายที่ตัวชี้วัด",
        ),
        callout(
            "น้ำตาลในเลือด",
            "ระบบเก็บค่าไว้ในบันทึก Vital Signs ของระบบคลินิก "
            "ค่าน้อยกว่า 70 หรือตั้งแต่ 140 mg/dL ขึ้นไปถือว่าผิดปกติสำหรับการคัดกรอง",
        ),
    ]

    flow += [
        p("9. การตรวจแล็บและการเก็บตัวอย่าง", "h1"),
        p(
            "เปิดโมดูล <b>การตรวจแล็บ</b> มีสองแท็บ: <b>การตรวจแล็บ</b> (สั่งตรวจและผล) "
            "และ <b>การเก็บตัวอย่าง</b> (สิ่งที่เจาะ/เก็บได้)",
        ),
        p("สั่งตรวจแล็บ", "h2"),
        bullets([
            "อยู่แท็บการตรวจแล็บ แล้วกด <b>+ สั่งตรวจแล็บ</b>",
            "เลือกผู้ป่วยและแม่แบบการตรวจ (จำเป็น) แพทย์ผู้สั่ง วันที่ และเวลาเป็นตัวเลือกเพิ่ม",
            "กด <b>สร้างใบตรวจ</b> แถวใหม่จะเป็น Draft",
        ]),
        p("บันทึกผล", "h2"),
        bullets([
            "คลิกแถวเพื่อเปิดใบตรวจ",
            "ถ้าแม่แบบสร้างรายการพารามิเตอร์ ให้กรอกผลแต่ละรายการ หน่วยตามแม่แบบ",
            "กด <b>บันทึกผล</b>",
            "สถานะที่เห็น: Draft, Completed, Approved, Rejected, Cancelled สถานะควบคุมโดยขั้นตอนในระบบคลินิก ไม่ได้เลือกตอนสร้างใบ",
        ]),
        p("บันทึกการเก็บตัวอย่าง", "h2"),
        bullets([
            "สลับไปแท็บ <b>การเก็บตัวอย่าง</b>",
            "กด <b>+ เก็บตัวอย่าง</b>",
            "เลือกผู้ป่วย (จำเป็น) จะเลือกชนิดตัวอย่าง (เลือด ซีรัม ปัสสาวะ ฯลฯ) วันเวลาที่เก็บ และรายละเอียดก็ได้",
            "กด <b>บันทึกการเก็บตัวอย่าง</b>",
            "สถานะ: รอดำเนินการ (Pending) เก็บบางส่วน (Partly Collected) เก็บแล้ว (Collected)",
        ]),
        callout(
            "แม่แบบและชนิดตัวอย่าง",
            "ต้องมี Lab Test Template และ Lab Test Sample ในระบบคลินิกก่อน "
            "ถ้าไม่มี ฟอร์มจะแจ้งไว้ สร้างที่ Healthcare ในระบบคลินิก "
            "หรือดูที่ ข้อมูลหลัก → แม่แบบการตรวจแล็บ",
        ),
    ]

    flow += [
        p("10. ผู้ป่วยใน", "h1"),
        p(
            "โมดูลนี้เป็น <b>รายการดูอย่างเดียว</b> ของบันทึกผู้ป่วยใน "
            "ไม่สามารถรับเข้าหรือจำหน่ายผู้ป่วยจาก Health Passport",
        ),
        bullets([
            "กรอง Admission Scheduled / Admitted / Discharge Scheduled / Discharged",
            "คลิกแถวเพื่อดูวันกำหนด เวลารับเข้า/จำหน่าย แพทย์ แผนก และบริษัท",
            "การรับเข้าและจำหน่ายทำผ่าน Patient Encounter ใน ระบบสุขภาพของคลินิก",
        ]),
    ]

    flow += [
        p("11. หัตถการ", "h1"),
        p("หัตถการที่ผูกกับผู้ป่วย เช่น ทำแผล ตรวจหัวใจด้วยคลื่นเสียง พ่นยา", "body"),
        bullets([
            "กรอง Draft, Pending, In Progress, Completed, Cancelled",
            "กด <b>+ เพิ่มหัตถการ</b> เลือกผู้ป่วยและแม่แบบหัตถการ (จำเป็น) แพทย์กับวันเริ่มเป็นตัวเลือก",
            "คลิกแถวเพื่อดูรายละเอียดเต็ม",
        ]),
        callout(
            "ต้องมีแม่แบบ",
            "ต้องมี Clinical Procedure Template ในระบบคลินิกก่อนจึงจะกำหนดหัตถการได้ "
            "ถ้าไม่มีแม่แบบ ฟอร์มจะเตือน",
        ),
    ]

    flow += [
        p("12. ข้อมูลหลัก", "h1"),
        p(
            "ข้อมูลหลักเป็นรายการอ้างอิงแบบดูอย่างเดียว ใช้ตรวจว่าระบบคลินิกมีรายชื่อและหมวด "
            "ที่ฟอร์มต้องการ ไม่สร้างข้อมูลหลักใน Health Passport",
        ),
        table(
            ["แท็บ", "แสดงอะไร"],
            [
                ["แพทย์", "Healthcare Practitioner — ชื่อ แผนก มือถือ สถานะ"],
                ["แผนก", "Medical Department"],
                ["ประเภทนัดหมาย", "ประเภทและระยะเวลาเริ่มต้น (นาที)"],
                ["แม่แบบการตรวจแล็บ", "ชื่อการตรวจ รหัส กลุ่ม"],
                ["หน่วยบริการ", "หอผู้ป่วย ห้อง สถานะครองเตียง"],
            ],
            [48 * mm, w - 48 * mm],
        ),
        Spacer(1, 4 * mm),
        p("ช่องค้นหาด้านบนกรองทุกคอลัมน์ของแท็บที่เปิดอยู่", "body"),
    ]

    flow += [
        p("13. เกณฑ์สัญญาณชีพผิดปกติ", "h1"),
        p(
            "ใช้ทำเครื่องหมายสีแดง ตัวกรองเฉพาะผิดปกติ การแจ้งเตือนบนแดชบอร์ด "
            "และตัวชี้วัดผลตรวจผิดปกติ เป็นธงคัดกรอง ไม่ใช่การวินิจฉัย",
        ),
        table(
            ["รายการ", "ถือว่าผิดปกติเมื่อ"],
            [
                ["อุณหภูมิ", "≥ 38.0 °C"],
                ["ชีพจร", "≥ 100 หรือ ≤ 50 ครั้ง/นาที"],
                ["อัตราหายใจ", "≥ 22 ครั้ง/นาที"],
                ["ความดันโลหิต", "ตัวบน ≥ 140 หรือตัวล่าง ≥ 90 mmHg"],
                ["น้ำตาลในเลือด (คัดกรอง/สุ่ม)", "น้อยกว่า 70 หรือ ≥ 140 mg/dL"],
            ],
            [58 * mm, w - 58 * mm],
        ),
        Spacer(1, 4 * mm),
        p(
            "ดัชนีมวลกายบนหน้าตัวชี้วัดใช้ส่วนสูง (ม.) และน้ำหนัก (กก.): "
            "น้ำหนักน้อย &lt; 18.5 ปกติ 18.5–24.9 น้ำหนักเกิน 25–29.9 อ้วน ≥ 30 "
            "ถ้ากรอกส่วนสูงเป็นเซนติเมตร (เช่น 165) ระบบจะถือว่าเป็นเซนติเมตรให้อัตโนมัติ",
        ),
    ]

    flow += [
        p("14. แก้ปัญหาเบื้องต้น", "h1"),
        table(
            ["สิ่งที่เห็น", "ให้ทำอย่างไร"],
            [
                ["เข้าสู่ระบบไม่สำเร็จ", "ใช้บัญชีคลินิก ให้ผู้ดูแลตรวจว่าผู้ใช้เปิดอยู่และมีบทบาท Healthcare (เช่น Physician, Nursing User, Laboratory User)"],
                ["แถบเหลือง “โหมดตัวอย่าง”", "แอปยังไม่เชื่อมต่อระบบคลินิก อย่าบันทึกเคสจริงจนกว่าผู้ดูแลจะเชื่อมเซิร์ฟเวอร์"],
                ["ขึ้น Invalid Request ตอนบันทึก", "ออกจากระบบ รีเฟรชแบบแข็ง (Ctrl+Shift+R) เข้าใหม่ แล้วบันทึกอีกครั้ง เพื่อต่ออายุโทเคนความปลอดภัย"],
                ["รายการในฟอร์มนัด/หัตถการ/แล็บว่าง", "สร้างข้อมูลหลักที่ขาดในระบบคลินิก (ประเภท นัด แพทย์ แม่แบบหัตถการ แม่แบบแล็บ หรือชนิดตัวอย่าง) แล้วดูที่ข้อมูลหลัก"],
                ["บันทึกสัญญาณชีพแล้วไม่มีน้ำตาล", "รายการอื่นยังขึ้น ให้ผู้ดูแลตรวจว่ามีฟิลด์น้ำตาลบน Vital Signs ในระบบคลินิก"],
                ["รับเข้าผู้ป่วยที่นี่ไม่ได้", "เป็นไปตามออกแบบ ใช้ Patient Encounter ใน ระบบสุขภาพของคลินิก"],
                ["ถูกเด้งกลับหน้าเข้าสู่ระบบ", "เซสชันหมดอายุ เข้าใหม่ ข้อมูลในฟอร์มที่ยังไม่กดบันทึกจะหาย — กดบันทึกก่อนเดินจากเครื่อง"],
                ["มือถือดูเป็นแนวตั้งซ้อนกัน", "เปิดปุ่มเมนูเพื่อสลับโมดูล ตารางเลื่อนซ้ายขวาได้เมื่อมีหลายคอลัมน์"],
            ],
            [50 * mm, w - 50 * mm],
        ),
        Spacer(1, 6 * mm),
        p("แนวปฏิบัติที่โต๊ะงาน", "h2"),
        bullets([
            "ค้นหาก่อนสร้างผู้ป่วย — เลี่ยงรหัสซ้ำ",
            "บันทึกสัญญาณชีพกับผู้ป่วยที่ถูกคน และวันที่วันนี้",
            "เช็คอินเมื่อผู้ป่วยมาถึง ปิดการเยี่ยมเมื่อจบการตรวจ",
            "สั่งตรวจแล็บ แล้วบันทึกการเก็บตัวอย่างเมื่อเจาะเลือดหรือเก็บปัสสาวะ",
            "ออกจากระบบเมื่อหมดกะ",
        ]),

    ]
    return flow


def build():
    doc = SimpleDocTemplate(
        OUT,
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=18 * mm,
        bottomMargin=16 * mm,
        title="คู่มือการใช้งาน Health Passport",
        author="BPS Tech",
        subject="คู่มือเจ้าหน้าที่สำหรับแดชบอร์ดคัดกรอง Health Passport",
    )
    story = []
    story += cover_page()
    story += contents()
    story += chapters()
    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    print("Wrote", OUT)


if __name__ == "__main__":
    build()
