from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Iterable, Sequence

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "docs" / "manual_assets"
OUTPUT = ROOT / "docs" / "Hostel Registry User Manual.docx"

INK = "1C2B39"
BRASS = "B0812E"
BRASS_DARK = "8C6A26"
PAPER = "F6F1E4"
LINE = "D8CCA9"
BLUE = "2E74B5"
DARK_BLUE = "1F4D78"
MUTED = "64748B"
LIGHT_BLUE = "E8EEF5"
LIGHT_GRAY = "F2F4F7"
WHITE = "FFFFFF"
GREEN = "3F6B4A"
RED = "9C3B2E"


def rgb(hex_color: str) -> RGBColor:
    hex_color = hex_color.strip("#")
    return RGBColor(int(hex_color[0:2], 16), int(hex_color[2:4], 16), int(hex_color[4:6], 16))


def set_run_font(run, size: float | None = None, color: str | None = None, bold: bool | None = None, italic: bool | None = None):
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    run._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    if size is not None:
        run.font.size = Pt(size)
    if color is not None:
        run.font.color.rgb = rgb(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=80, start=120, bottom=80, end=120):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for m, v in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{m}"))
        if node is None:
            node = OxmlElement(f"w:{m}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(v))
        node.set(qn("w:type"), "dxa")


def set_cell_width(cell, width_dxa: int):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(width_dxa))
    tc_w.set(qn("w:type"), "dxa")


def set_table_geometry(table, widths_dxa: Sequence[int], indent_dxa: int = 120):
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = False
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(sum(widths_dxa)))
    tbl_w.set(qn("w:type"), "dxa")

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), str(indent_dxa))
    tbl_ind.set(qn("w:type"), "dxa")

    grid = tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for idx, cell in enumerate(row.cells):
            set_cell_width(cell, widths_dxa[idx])
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def paragraph_border_bottom(paragraph, color: str = BRASS, size: int = 8, space: int = 8):
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is None:
        p_bdr = OxmlElement("w:pBdr")
        p_pr.append(p_bdr)
    bottom = p_bdr.find(qn("w:bottom"))
    if bottom is None:
        bottom = OxmlElement("w:bottom")
        p_bdr.append(bottom)
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), str(space))
    bottom.set(qn("w:color"), color)


def add_page_number(paragraph):
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "1"
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.extend([fld_begin, instr, fld_sep, text, fld_end])


def setup_document() -> Document:
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(11)
    normal.font.color.rgb = rgb(INK)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.25

    for style_name, size, color, before, after in [
        ("Heading 1", 16, BLUE, 18, 10),
        ("Heading 2", 13, BLUE, 14, 7),
        ("Heading 3", 12, DARK_BLUE, 10, 5),
    ]:
        style = styles[style_name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(size)
        style.font.color.rgb = rgb(color)
        style.font.bold = True
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.line_spacing = 1.25

    for style_name in ["List Bullet", "List Number"]:
        style = styles[style_name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(11)
        style.paragraph_format.left_indent = Inches(0.375)
        style.paragraph_format.first_line_indent = Inches(-0.188)
        style.paragraph_format.space_after = Pt(4)
        style.paragraph_format.line_spacing = 1.25

    header = section.header.paragraphs[0]
    header.text = "Hostel Registry User Manual"
    header.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_run_font(header.runs[0], size=9.5, color=MUTED, bold=True)
    paragraph_border_bottom(header, color=LINE, size=4, space=2)

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = footer.add_run("Page ")
    set_run_font(r, size=9, color=MUTED)
    add_page_number(footer)
    return doc


def add_paragraph(doc: Document, text: str = "", style: str | None = None, bold_prefix: str | None = None):
    p = doc.add_paragraph(style=style)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.25
    if bold_prefix and text.startswith(bold_prefix):
        r1 = p.add_run(bold_prefix)
        set_run_font(r1, bold=True)
        r2 = p.add_run(text[len(bold_prefix):])
        set_run_font(r2)
    else:
        r = p.add_run(text)
        set_run_font(r)
    return p


def create_bullet_list_id(doc: Document) -> int:
    numbering = doc.part.numbering_part.element
    abstract_ids = [
        int(el.get(qn("w:abstractNumId")))
        for el in numbering.findall(qn("w:abstractNum"))
        if el.get(qn("w:abstractNumId")) is not None
    ]
    num_ids = [
        int(el.get(qn("w:numId")))
        for el in numbering.findall(qn("w:num"))
        if el.get(qn("w:numId")) is not None
    ]
    abstract_id = (max(abstract_ids) + 1) if abstract_ids else 1
    num_id = (max(num_ids) + 1) if num_ids else 1

    abstract = OxmlElement("w:abstractNum")
    abstract.set(qn("w:abstractNumId"), str(abstract_id))

    multi_level = OxmlElement("w:multiLevelType")
    multi_level.set(qn("w:val"), "singleLevel")
    abstract.append(multi_level)

    lvl = OxmlElement("w:lvl")
    lvl.set(qn("w:ilvl"), "0")

    start = OxmlElement("w:start")
    start.set(qn("w:val"), "1")
    lvl.append(start)

    num_fmt = OxmlElement("w:numFmt")
    num_fmt.set(qn("w:val"), "bullet")
    lvl.append(num_fmt)

    lvl_text = OxmlElement("w:lvlText")
    lvl_text.set(qn("w:val"), "•")
    lvl.append(lvl_text)

    lvl_jc = OxmlElement("w:lvlJc")
    lvl_jc.set(qn("w:val"), "left")
    lvl.append(lvl_jc)

    p_pr = OxmlElement("w:pPr")
    tabs = OxmlElement("w:tabs")
    tab = OxmlElement("w:tab")
    tab.set(qn("w:val"), "num")
    tab.set(qn("w:pos"), "540")
    tabs.append(tab)
    ind = OxmlElement("w:ind")
    ind.set(qn("w:left"), "540")
    ind.set(qn("w:hanging"), "270")
    p_pr.append(tabs)
    p_pr.append(ind)
    lvl.append(p_pr)

    r_pr = OxmlElement("w:rPr")
    fonts = OxmlElement("w:rFonts")
    fonts.set(qn("w:ascii"), "Calibri")
    fonts.set(qn("w:hAnsi"), "Calibri")
    fonts.set(qn("w:hint"), "default")
    r_pr.append(fonts)
    lvl.append(r_pr)

    abstract.append(lvl)
    numbering.append(abstract)

    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(num_id))
    abstract_ref = OxmlElement("w:abstractNumId")
    abstract_ref.set(qn("w:val"), str(abstract_id))
    num.append(abstract_ref)
    numbering.append(num)
    return num_id


def add_bullets(doc: Document, items: Iterable[str]):
    num_id = create_bullet_list_id(doc)
    for item in items:
        p = doc.add_paragraph()
        p_pr = p._p.get_or_add_pPr()
        num_pr = OxmlElement("w:numPr")
        ilvl = OxmlElement("w:ilvl")
        ilvl.set(qn("w:val"), "0")
        num_id_el = OxmlElement("w:numId")
        num_id_el.set(qn("w:val"), str(num_id))
        num_pr.append(ilvl)
        num_pr.append(num_id_el)
        p_pr.append(num_pr)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.25
        r = p.add_run(item)
        set_run_font(r)


def add_plain_lines(doc: Document, items: Iterable[str]):
    for item in items:
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.2)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.2
        r = p.add_run(item)
        set_run_font(r)


def create_numbered_list_id(doc: Document) -> int:
    numbering = doc.part.numbering_part.element
    abstract_ids = [
        int(el.get(qn("w:abstractNumId")))
        for el in numbering.findall(qn("w:abstractNum"))
        if el.get(qn("w:abstractNumId")) is not None
    ]
    num_ids = [
        int(el.get(qn("w:numId")))
        for el in numbering.findall(qn("w:num"))
        if el.get(qn("w:numId")) is not None
    ]
    abstract_id = (max(abstract_ids) + 1) if abstract_ids else 1
    num_id = (max(num_ids) + 1) if num_ids else 1

    abstract = OxmlElement("w:abstractNum")
    abstract.set(qn("w:abstractNumId"), str(abstract_id))

    multi_level = OxmlElement("w:multiLevelType")
    multi_level.set(qn("w:val"), "singleLevel")
    abstract.append(multi_level)

    lvl = OxmlElement("w:lvl")
    lvl.set(qn("w:ilvl"), "0")

    start = OxmlElement("w:start")
    start.set(qn("w:val"), "1")
    lvl.append(start)

    num_fmt = OxmlElement("w:numFmt")
    num_fmt.set(qn("w:val"), "decimal")
    lvl.append(num_fmt)

    lvl_text = OxmlElement("w:lvlText")
    lvl_text.set(qn("w:val"), "%1.")
    lvl.append(lvl_text)

    lvl_jc = OxmlElement("w:lvlJc")
    lvl_jc.set(qn("w:val"), "left")
    lvl.append(lvl_jc)

    p_pr = OxmlElement("w:pPr")
    tabs = OxmlElement("w:tabs")
    tab = OxmlElement("w:tab")
    tab.set(qn("w:val"), "num")
    tab.set(qn("w:pos"), "540")
    tabs.append(tab)
    ind = OxmlElement("w:ind")
    ind.set(qn("w:left"), "540")
    ind.set(qn("w:hanging"), "270")
    p_pr.append(tabs)
    p_pr.append(ind)
    lvl.append(p_pr)
    abstract.append(lvl)
    numbering.append(abstract)

    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(num_id))
    abstract_ref = OxmlElement("w:abstractNumId")
    abstract_ref.set(qn("w:val"), str(abstract_id))
    num.append(abstract_ref)
    numbering.append(num)
    return num_id


def add_numbered(doc: Document, items: Iterable[str]):
    num_id = create_numbered_list_id(doc)
    for item in items:
        p = doc.add_paragraph()
        p_pr = p._p.get_or_add_pPr()
        num_pr = OxmlElement("w:numPr")
        ilvl = OxmlElement("w:ilvl")
        ilvl.set(qn("w:val"), "0")
        num_id_el = OxmlElement("w:numId")
        num_id_el.set(qn("w:val"), str(num_id))
        num_pr.append(ilvl)
        num_pr.append(num_id_el)
        p_pr.append(num_pr)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.25
        r = p.add_run(item)
        set_run_font(r)


def add_callout(doc: Document, title: str, text: str, tone: str = "info"):
    fill = {"info": LIGHT_BLUE, "warn": "FFF8E1", "good": "EAF6EF"}.get(tone, LIGHT_BLUE)
    border = {"info": BLUE, "warn": BRASS_DARK, "good": GREEN}.get(tone, BLUE)
    table = doc.add_table(rows=1, cols=1)
    set_table_geometry(table, [9360], indent_dxa=120)
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    set_cell_margins(cell, top=120, start=160, bottom=120, end=160)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(title)
    set_run_font(r, size=10.5, color=border, bold=True)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.line_spacing = 1.2
    r2 = p2.add_run(text)
    set_run_font(r2, size=10.5, color=INK)
    doc.add_paragraph()


def add_table(doc: Document, headers: Sequence[str], rows: Sequence[Sequence[str]], widths: Sequence[int]):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    set_table_geometry(table, widths, indent_dxa=120)
    hdr = table.rows[0].cells
    for idx, text in enumerate(headers):
        set_cell_shading(hdr[idx], LIGHT_BLUE)
        p = hdr[idx].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(text)
        set_run_font(r, size=9.5, color=DARK_BLUE, bold=True)
    for row_values in rows:
        cells = table.add_row().cells
        for idx, text in enumerate(row_values):
            p = cells[idx].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.15
            r = p.add_run(text)
            set_run_font(r, size=9.5, color=INK)
    set_table_geometry(table, widths, indent_dxa=120)
    doc.add_paragraph()
    return table


def add_image(doc: Document, file_name: str, caption: str, width: float = 6.25):
    image_path = ASSET_DIR / file_name
    if not image_path.exists():
        add_callout(doc, "Missing visual", f"Expected screenshot was not found: {file_name}", "warn")
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(image_path), width=Inches(width))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(8)
    r = cap.add_run(caption)
    set_run_font(r, size=9, color=MUTED, italic=True)


def font(size=24, bold=False):
    candidates = [
        "C:/Windows/Fonts/calibrib.ttf" if bold else "C:/Windows/Fonts/calibri.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default()


def pil_color(hex_color: str) -> str:
    return hex_color if hex_color.startswith("#") else f"#{hex_color}"


def draw_box(draw, box, label, fill, outline, label_color=INK, sublabel=None):
    draw.rounded_rectangle(box, radius=14, fill=pil_color(fill), outline=pil_color(outline), width=2)
    x1, y1, x2, y2 = box
    draw.text((x1 + 18, y1 + 18), label, font=font(26, True), fill=pil_color(label_color))
    if sublabel:
        draw.text((x1 + 18, y1 + 54), sublabel, font=font(18), fill=pil_color(label_color))


def draw_arrow(draw, start, end, color=BRASS):
    draw.line([start, end], fill=pil_color(color), width=4)
    ex, ey = end
    sx, sy = start
    if ex >= sx:
        points = [(ex, ey), (ex - 14, ey - 9), (ex - 14, ey + 9)]
    else:
        points = [(ex, ey), (ex + 14, ey - 9), (ex + 14, ey + 9)]
    draw.polygon(points, fill=pil_color(color))


def build_diagrams():
    ASSET_DIR.mkdir(parents=True, exist_ok=True)

    img = Image.new("RGB", (1500, 780), pil_color(PAPER))
    d = ImageDraw.Draw(img)
    d.text((60, 42), "Access Flow", font=font(36, True), fill=pil_color(INK))
    d.text((60, 90), "All web users start at the landing page. The admin desktop app opens admin mode directly.", font=font(22), fill=pil_color(MUTED))
    draw_box(d, (70, 180, 410, 310), "Landing Page", "#FFFFFF", LINE, sublabel="http://localhost:3000")
    draw_box(d, (565, 95, 935, 245), "Staff/Admin Portal", "#FFFFFF", BLUE, sublabel="RBAC dashboard modules")
    draw_box(d, (565, 310, 935, 460), "Resident Portal", "#FFFFFF", GREEN, sublabel="Booking, leave, complaints")
    draw_box(d, (70, 500, 410, 650), "Admin Desktop App", "#FFFFFF", BRASS, sublabel="Standalone installer")
    draw_box(d, (1060, 205, 1410, 355), "Backend API", "#FFFFFF", DARK_BLUE, sublabel="PostgreSQL data store")
    draw_arrow(d, (410, 245), (565, 170))
    draw_arrow(d, (410, 245), (565, 385), GREEN)
    draw_arrow(d, (410, 575), (565, 170), BRASS)
    draw_arrow(d, (935, 170), (1060, 280), BLUE)
    draw_arrow(d, (935, 385), (1060, 280), GREEN)
    img.save(ASSET_DIR / "diagram-access-flow.png")

    img = Image.new("RGB", (1500, 780), pil_color(PAPER))
    d = ImageDraw.Draw(img)
    d.text((60, 42), "Resident Booking Lifecycle", font=font(36, True), fill=pil_color(INK))
    steps = [
        ((70, 170, 370, 310), "1. Select Bed", "Resident chooses block, room, bed"),
        ((445, 170, 745, 310), "2. Submit", "Optional note is recorded"),
        ((820, 170, 1120, 310), "3. Allocate", "Bed and resident record update"),
        ((1195, 170, 1430, 310), "4. Audit", "Booking event is logged"),
    ]
    for box, title, sub in steps:
        draw_box(d, box, title, "#FFFFFF", BRASS, sublabel=sub)
    draw_arrow(d, (370, 240), (445, 240))
    draw_arrow(d, (745, 240), (820, 240))
    draw_arrow(d, (1120, 240), (1195, 240))
    draw_box(d, (240, 470, 610, 630), "Admin Verification", "#FFFFFF", BLUE, sublabel="View assignment in Blocks")
    draw_box(d, (890, 470, 1260, 630), "Resident History", "#FFFFFF", GREEN, sublabel="Booking status remains visible")
    draw_arrow(d, (970, 310), (425, 470), BLUE)
    draw_arrow(d, (970, 310), (1075, 470), GREEN)
    img.save(ASSET_DIR / "diagram-booking-lifecycle.png")

    img = Image.new("RGB", (1500, 780), pil_color(PAPER))
    d = ImageDraw.Draw(img)
    d.text((60, 42), "Security and RBAC Model", font=font(36, True), fill=pil_color(INK))
    draw_box(d, (70, 170, 430, 320), "User Account", "#FFFFFF", LINE, sublabel="Name, email, password")
    draw_box(d, (570, 170, 930, 320), "Role", "#FFFFFF", BRASS, sublabel="super_admin, admin, staff...")
    draw_box(d, (1070, 170, 1430, 320), "Permissions", "#FFFFFF", BLUE, sublabel="Visible modules and actions")
    draw_arrow(d, (430, 245), (570, 245))
    draw_arrow(d, (930, 245), (1070, 245))
    draw_box(d, (170, 485, 565, 640), "Audit Trail", "#FFFFFF", DARK_BLUE, label_color=DARK_BLUE, sublabel="Logins and operations")
    draw_box(d, (800, 485, 1260, 640), "Session Protection", "#FFFFFF", RED, label_color=RED, sublabel="Timeout and failed-attempt lockout")
    draw_arrow(d, (750, 320), (368, 485), DARK_BLUE)
    draw_arrow(d, (750, 320), (1030, 485), RED)
    img.save(ASSET_DIR / "diagram-rbac-security.png")


def cover(doc: Document):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(96)
    r = p.add_run("Hostel Registry")
    set_run_font(r, size=30, color=INK, bold=True)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(20)
    r = p.add_run("Complete User Manual")
    set_run_font(r, size=18, color=BRASS_DARK, bold=True)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("For administrators, hostel staff, and residents/students")
    set_run_font(r, size=12, color=MUTED)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(60)
    r = p.add_run("Prepared: 11 August 2026")
    set_run_font(r, size=11, color=MUTED, italic=True)

    table = doc.add_table(rows=4, cols=2)
    set_table_geometry(table, [2500, 6860], indent_dxa=120)
    details = [
        ("Project", "Hostel Registry"),
        ("Primary web entry", "http://localhost:3000 or the deployed server URL"),
        ("Admin desktop app", "Standalone installer downloaded from the admin dashboard footer"),
        ("Important naming rule", "Residents and students refer to the same person in this system."),
    ]
    for row, (label, value) in zip(table.rows, details):
        set_cell_shading(row.cells[0], LIGHT_BLUE)
        for idx, text in enumerate((label, value)):
            p = row.cells[idx].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            run = p.add_run(text)
            set_run_font(run, size=10.5, color=DARK_BLUE if idx == 0 else INK, bold=idx == 0)
    doc.add_page_break()


def table_of_contents(doc: Document):
    doc.add_heading("Contents", level=1)
    add_bullets(doc, [
        "1. System Overview",
        "2. Access, Sign-in, and Sessions",
        "3. Roles and Permissions (RBAC)",
        "4. Admin Dashboard",
        "5. Resident/Student Registry",
        "6. Blocks, Rooms, Beds, and Booking",
        "7. Gate Movement, Leave, and Checkout",
        "8. Roll Call",
        "9. Complaints",
        "10. Noticeboard",
        "11. Visitors",
        "12. Audit Trail, Reports, and Security",
        "13. Resident/Student Portal",
        "14. Admin Desktop Application",
        "15. Registration Database Sync and Operations",
        "16. Troubleshooting and Quick Reference",
    ])
    doc.add_page_break()


def build_manual():
    build_diagrams()
    doc = setup_document()
    cover(doc)
    table_of_contents(doc)

    doc.add_heading("1. System Overview", level=1)
    add_paragraph(doc, "Hostel Registry is a hostel operations system for managing resident records, block and bed inventory, gate movement, roll call, complaints, noticeboard communication, visitors, audit logs, and role-based staff access.")
    add_callout(doc, "Terminology", "In this project, resident and student mean the same person. The interface may use either word depending on the workflow, but both refer to the same record in the registry.", "info")
    doc.add_heading("Core capabilities", level=2)
    add_bullets(doc, [
        "Public landing page as the only web entry point for staff and resident sign-in.",
        "Admin and staff dashboard with RBAC-controlled modules.",
        "Resident/student portal for bed booking, leave or checkout requests, complaints, and noticeboard viewing.",
        "Blocks, rooms, and beds inventory with assignment visibility.",
        "Official student registration database sync to prevent unauthorized public registration.",
        "Audit logs for authentication and system operations.",
        "Separate standalone admin desktop application that uses the same backend system.",
    ])
    add_image(doc, "diagram-access-flow.png", "Figure 1. Access routes into Hostel Registry.")
    add_image(doc, "01-landing-page.png", "Figure 2. Public landing page and entry point.")

    doc.add_heading("2. Access, Sign-in, and Sessions", level=1)
    doc.add_heading("Web entry point", level=2)
    add_paragraph(doc, "Open the system from the web entry URL. In local Docker usage this is http://localhost:3000. In production, use the deployed domain provided by the administrator.")
    add_numbered(doc, [
        "Open the landing page.",
        "Choose Open management portal or Sign in for staff/admin access.",
        "Choose Resident access for resident/student self-service.",
        "Enter the assigned account credentials.",
        "Use the visible modules according to the permissions granted to the signed-in role.",
    ])
    doc.add_heading("Admin and staff sign-in", level=2)
    add_bullets(doc, [
        "Admin accounts use an email address and password.",
        "The Use demo button may be available in seeded development environments to fill a sample account.",
        "The system tracks failed login attempts and login activity for audit review.",
        "Inactive admin sessions show a timeout warning and expire for security.",
    ])
    doc.add_heading("Resident/student sign-in", level=2)
    add_bullets(doc, [
        "Residents sign in using their roll number or linked resident account email.",
        "There is no public self-registration form. Resident accounts must come from the official registration database sync or authorized staff setup.",
        "After sign-in, residents see only their own booking, leave, complaint, gate, and noticeboard data.",
    ])
    add_callout(doc, "Session behavior", "The admin portal has a short inactivity timeout. If a timeout warning appears, use Extend Session to continue or Log Out Now to close the session cleanly.", "warn")

    doc.add_heading("3. Roles and Permissions (RBAC)", level=1)
    add_paragraph(doc, "RBAC controls which modules a staff user can see and which protected actions they can perform. Super admins can manage users and the permissions matrix.")
    add_image(doc, "diagram-rbac-security.png", "Figure 3. RBAC and security model.")
    add_table(doc, ["Role", "Typical access"], [
        ("super_admin", "Full system access, user management, RBAC matrix, audit logs, admin desktop download."),
        ("admin", "Hostel operations, blocks, residents, gate, roll call, complaints, noticeboard, visitors, audit, admin desktop download."),
        ("hostel_manager", "Assigned-block operations, resident visibility for assigned block, room and bed work, complaints and reports."),
        ("warden", "General hostel operations including residents, gate, roll call, complaints, visitors, and reports."),
        ("receptionist", "Front-desk workflows such as residents lookup, gate movement, complaints, announcements, visitors, and reports."),
        ("staff", "Limited operational access, especially gate and visitor workflows."),
        ("student/resident", "Resident portal only: booking, leave/checkout, complaints, and notices."),
    ], [1900, 7460])
    doc.add_heading("Manage staff accounts", level=2)
    add_numbered(doc, [
        "Open Users (RBAC).",
        "Use Add new user to create a staff account with name, email, role, and password.",
        "Use the edit action to change a user's name, email, role, or password.",
        "Use the delete action only when the account should no longer access the system.",
        "Super admins can open Permissions Matrix to adjust module access by role.",
    ])
    add_image(doc, "07-rbac-users.png", "Figure 4. User and RBAC management screen.")

    doc.add_heading("4. Admin Dashboard", level=1)
    add_paragraph(doc, "The Overview dashboard summarizes the live operational state of the hostel. It is the first screen after admin or staff sign-in.")
    add_bullets(doc, [
        "Residents on roll: total active resident/student records.",
        "Currently out: residents whose latest gate movement is OUT.",
        "Open complaints: unresolved complaint count.",
        "Noticeboard: count of announcements available in the system.",
        "Urgent notices: important messages shown at the top when targeted to all users or the user's block.",
        "Footer desktop flyer: the Admin Desktop Application installer appears in the footer only for super_admin and admin users.",
    ])
    add_image(doc, "02-admin-overview.png", "Figure 5. Admin overview dashboard.")
    add_image(doc, "03-admin-footer-desktop-download.png", "Figure 6. Admin desktop application download flyer in the dashboard footer.")

    doc.add_heading("5. Resident/Student Registry", level=1)
    add_paragraph(doc, "The Residents module is the central list of people living in the hostel. These are the same people referred to as students in account and portal workflows.")
    add_heading = doc.add_heading
    add_heading("Preferred registration source", level=2)
    add_paragraph(doc, "Use Sync registration DB to populate residents from the official student registration database. This prevents unauthorized public account creation and keeps resident identities aligned with the institution's records.")
    add_bullets(doc, [
        "Search residents by name, roll number, block, room, phone, or guardian phone.",
        "Filter by block when managing a specific hostel block.",
        "Sync registration DB imports/updates records and can create linked resident portal accounts.",
        "Add resident and edit resident are available for authorized administrative maintenance.",
        "Delete resident should be used carefully because it removes the record from the registry.",
    ])
    add_image(doc, "05-resident-registry-sync.png", "Figure 7. Resident registry and official registration database sync.")
    add_callout(doc, "Unauthorized registration control", "The project intentionally removes public resident self-registration. New resident accounts should come through the registration database sync or authorized staff workflows.", "good")

    doc.add_heading("6. Blocks, Rooms, Beds, and Booking", level=1)
    add_paragraph(doc, "The Blocks module manages hostel structure and bed availability. It is also where staff can verify which resident is assigned to a specific bed.")
    add_image(doc, "04-block-room-bed-inventory.png", "Figure 8. Block, room, and bed inventory.")
    doc.add_heading("Manage blocks", level=2)
    add_numbered(doc, [
        "Open Hostel Blocks.",
        "Use Add New Block to create a block with name, manager, manager email, gender allocation, floors, and notes.",
        "Use edit to update a block's details.",
        "Use View Rooms & Beds to open the detailed room and bed matrix.",
        "Super admins can delete a block when it should be removed from the inventory.",
    ])
    doc.add_heading("Manage rooms and beds", level=2)
    add_numbered(doc, [
        "Open the block details modal.",
        "Use Add Room to create a room with floor and bed capacity.",
        "Each room creates bed positions that can be assigned or left vacant.",
        "Use Assign or Reassign to link a resident to a bed.",
        "Choose Leave Bed Vacant to unassign a bed.",
    ])
    doc.add_heading("Resident booking lifecycle", level=2)
    add_paragraph(doc, "Residents can select a block, room, and available bed from their portal. The booking is recorded and the resident allocation is updated so staff can see the current assignment in the Blocks and Residents modules.")
    add_image(doc, "diagram-booking-lifecycle.png", "Figure 9. Resident booking lifecycle.")
    add_bullets(doc, [
        "Unavailable beds appear disabled in the resident portal.",
        "A resident can include an optional booking note.",
        "The booking history remains visible to the resident.",
        "Staff can confirm assignments in the Blocks module and through resident records.",
    ])

    doc.add_heading("7. Gate Movement, Leave, and Checkout", level=1)
    add_paragraph(doc, "The Check In / Out module records movement at the hostel gate and handles resident leave or checkout requests.")
    add_bullets(doc, [
        "Action tab: search a resident and log IN or OUT movement with reason, destination, and expected return.",
        "Currently out tab: view residents whose latest gate log is OUT and use quick check-in where appropriate.",
        "Leave requests tab: review resident-submitted leave or checkout requests.",
        "Overdue alerts: highlight residents who have not returned by the expected time.",
    ])
    add_numbered(doc, [
        "Open Check In / Out.",
        "For direct gate movement, search and select a resident.",
        "Enter reason, destination, and expected return where applicable.",
        "Choose Check Out or Check In.",
        "For leave requests, open Leave Requests and choose Approved, Rejected, Checked Out, or Returned with a staff response when needed.",
    ])
    add_image(doc, "06-gate-leave-requests.png", "Figure 10. Gate leave and checkout request review.")

    doc.add_heading("8. Roll Call", level=1)
    add_paragraph(doc, "Roll Call records resident attendance by block and date. It supports accountability checks and exports.")
    add_numbered(doc, [
        "Open Roll Call.",
        "Choose a block or all residents.",
        "Start roll call to load the roster.",
        "Mark each resident as Present, Absent, or On Leave.",
        "Save the roll call session.",
        "Use CSV or PDF export when a report is needed.",
    ])
    add_bullets(doc, [
        "Residents can be filtered by block.",
        "Saved roll call sessions remain available in the roll call history.",
        "Use On Leave when the resident has an approved leave state or known absence.",
    ])

    doc.add_heading("9. Complaints", level=1)
    add_paragraph(doc, "Complaints can be created by staff on behalf of residents or filed directly from the resident portal. Staff can filter, update status, and record responses.")
    add_numbered(doc, [
        "Open Complaints.",
        "Use filters to narrow by status.",
        "Add a complaint by selecting the resident, category, priority, and description.",
        "Open an existing complaint to update its status or response.",
        "Export complaint lists to CSV or PDF when needed.",
    ])
    add_table(doc, ["Status", "Meaning"], [
        ("Open", "Complaint has been submitted and needs attention."),
        ("In Progress", "Staff have started work or investigation."),
        ("Resolved", "Issue has been handled and response can be reviewed."),
    ], [1900, 7460])

    doc.add_heading("10. Noticeboard", level=1)
    add_paragraph(doc, "The Noticeboard publishes announcements globally or to specific blocks. Residents see notices targeted to all blocks or their own assigned block.")
    add_bullets(doc, [
        "Categories include General, Maintenance, Event, and Urgent.",
        "Super admins and admins can post and delete announcements.",
        "Target All for global notices or a specific block for block-level messages.",
        "Urgent notices can appear prominently on the Overview dashboard.",
        "Noticeboard data can be exported to CSV or PDF.",
    ])
    add_image(doc, "11-resident-noticeboard.png", "Figure 11. Resident noticeboard view.")

    doc.add_heading("11. Visitors", level=1)
    add_paragraph(doc, "The Visitors module records guests entering the hostel to visit a resident. It captures visitor identity, contact, resident host, relation, purpose, time in, and time out.")
    add_numbered(doc, [
        "Open Visitors.",
        "Use the visitor form to enter visitor name and phone.",
        "Select the resident host.",
        "Record relation and purpose.",
        "Save the visitor entry at check-in.",
        "Use the checkout action when the visitor leaves.",
    ])
    add_bullets(doc, [
        "Visitor records are matched to resident names, roll numbers, blocks, and rooms.",
        "Export visitor logs where reporting is required.",
        "Use accurate checkout times to keep the live visitor log trustworthy.",
    ])

    doc.add_heading("12. Audit Trail, Reports, and Security", level=1)
    add_paragraph(doc, "Audit Trail records security-sensitive activity. It includes login activity and system operations.")
    add_bullets(doc, [
        "Login Activity Logs show success, failure, lockout, IP, device, and timestamp data.",
        "Operations & System Changes show actions such as resident updates, gate movement, announcements, user changes, block changes, and bed assignments.",
        "Filters help narrow by user, action, status, or date range.",
        "CSV and PDF exports support offline reporting.",
        "Session timeout and failed-attempt lockout reduce unauthorized access risk.",
    ])
    add_callout(doc, "Audit best practice", "Review audit and login logs regularly, especially after user-role changes, deleted records, failed sign-in bursts, and bed assignment changes.", "warn")

    doc.add_heading("13. Resident/Student Portal", level=1)
    add_paragraph(doc, "The resident/student portal is the self-service side of Hostel Registry. It is intentionally limited to the signed-in resident's own data.")
    add_image(doc, "08-resident-portal-home.png", "Figure 12. Resident portal overview.")
    doc.add_heading("Book bed, room, and block", level=2)
    add_numbered(doc, [
        "Sign in through Resident access.",
        "Open Booking.",
        "Review blocks and available rooms.",
        "Select an available bed.",
        "Add an optional booking note.",
        "Submit Booking.",
        "Review booking history below the form.",
    ])
    add_image(doc, "09-resident-booking.png", "Figure 13. Resident booking screen.")
    doc.add_heading("Request leave or checkout", level=2)
    add_numbered(doc, [
        "Open Leave / Checkout.",
        "Choose Leave or Checkout.",
        "Enter destination, dates, expected return, and reason.",
        "Submit Request.",
        "Wait for staff review and status update.",
    ])
    add_image(doc, "10-resident-leave-checkout.png", "Figure 14. Resident leave and checkout request screen.")
    doc.add_heading("File a complaint", level=2)
    add_numbered(doc, [
        "Open Complaints.",
        "Choose the complaint category.",
        "Choose Normal or High priority.",
        "Describe the issue clearly.",
        "File Complaint.",
        "Return later to check status and staff response.",
    ])
    doc.add_heading("View notices", level=2)
    add_bullets(doc, [
        "Open Noticeboard to view announcements available to your block.",
        "Urgent and maintenance notices should be read carefully.",
        "If a notice appears incorrect for your block, contact hostel staff.",
    ])

    doc.add_heading("14. Admin Desktop Application", level=1)
    add_paragraph(doc, "The admin desktop application is separate from the web landing flow. It is a standalone Electron application for admin management and uses the same Hostel Registry backend.")
    add_bullets(doc, [
        "Only super_admin and admin users can download the installer.",
        "The installer download flyer is always in the dashboard footer, not at the top of the dashboard.",
        "The desktop app opens the system in admin desktop mode and does not show the public landing page.",
        "Desktop authentication still requires an authorized admin account.",
        "If the desktop app is moved to a different server, configure it with the correct Hostel Registry server URL.",
    ])
    add_numbered(doc, [
        "Sign in to the web admin portal as super_admin or admin.",
        "Scroll to the dashboard footer.",
        "Use Download Installer under Admin Desktop Application.",
        "Run the installer on the admin workstation.",
        "Open Hostel Registry Admin and sign in with an admin account.",
    ])
    add_callout(doc, "Download errors", "A 401 response means you are not signed in. A 403 response means your role is not permitted to download the admin desktop installer.", "warn")

    doc.add_heading("15. Registration Database Sync and Operations", level=1)
    add_paragraph(doc, "The project is designed to link with an official student registration database. This is the recommended source for creating resident/student records and resident portal accounts.")
    add_table(doc, ["Environment variable", "Purpose"], [
        ("STUDENT_REGISTRATION_DATABASE_URL", "PostgreSQL connection string for the official registration database."),
        ("STUDENT_REGISTRATION_QUERY", "Optional SQL query returning rollNo, name, block, floor, room, phone, guardianPhone, and optional email."),
        ("STUDENT_REGISTRATION_DEFAULT_PASSWORD", "Optional initial password used when creating synced resident portal accounts."),
    ], [3400, 5960])
    doc.add_heading("Docker services", level=2)
    add_bullets(doc, [
        "frontend: serves the web application on port 3000 in the local Docker setup.",
        "backend: serves the API on port 5000 in the local Docker setup.",
        "db: PostgreSQL database used by the system.",
        "backend/downloads: contains the protected admin desktop installer file.",
    ])
    add_callout(doc, "Production note", "Replace localhost URLs with the deployed server domain. Keep registration database credentials, JWT secrets, and database passwords outside the frontend and out of public documentation.", "warn")

    doc.add_heading("16. Troubleshooting and Quick Reference", level=1)
    add_table(doc, ["Issue", "Likely cause", "What to do"], [
        ("Cannot sign in as admin", "Wrong email/password, locked account, or expired session.", "Use the correct admin account, wait for lockout to clear, or ask a super admin to reset the account."),
        ("Resident cannot sign in", "Resident account was not synced or password is incorrect.", "Run registration sync with account creation enabled or reset the resident account password."),
        ("Resident cannot book a bed", "No available bed selected or selected bed is occupied.", "Choose an available bed or ask staff to review the block inventory."),
        ("Leave request not reflected at gate", "Request has not been reviewed or checked out by staff.", "Staff should review the request in Check In / Out > Leave Requests."),
        ("Desktop installer download denied", "User is not a super_admin or admin.", "Sign in with an eligible admin account."),
        ("Notice not visible to resident", "Notice is targeted to another block.", "Post the notice to All or to the resident's block."),
        ("Data looks outdated", "Browser still has an old session or service cache.", "Refresh the page, sign out and back in, or restart the frontend container after deployment."),
    ], [2400, 3100, 3860])
    doc.add_heading("Daily admin checklist", level=2)
    add_bullets(doc, [
        "Review dashboard counts and urgent notices.",
        "Check currently out residents and overdue returns.",
        "Review leave or checkout requests.",
        "Respond to open complaints.",
        "Post or remove notices as needed.",
        "Review visitor records and pending checkouts.",
        "Check audit logs after sensitive changes.",
    ])
    doc.add_heading("Resident quick checklist", level=2)
    add_bullets(doc, [
        "Use Resident access from the landing page.",
        "Confirm current block, room, and bed on the overview.",
        "Use Booking to select an available bed.",
        "Use Leave / Checkout before leaving for approved trips.",
        "Use Complaints for maintenance, internet, plumbing, security, or other issues.",
        "Check Noticeboard for general, urgent, and block-level notices.",
    ])

    doc.core_properties.title = "Hostel Registry User Manual"
    doc.core_properties.subject = "Complete user manual for Hostel Registry"
    doc.core_properties.author = "Hostel Registry"
    doc.core_properties.keywords = "hostel, registry, resident, student, admin, RBAC, manual"
    doc.save(OUTPUT)


if __name__ == "__main__":
    build_manual()
    print(OUTPUT)
