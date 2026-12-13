"""Pitch deck Standalone - 10 slide, gaya gelap + aksen emerald."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

BASE = r"C:\Users\Naufal\standalone\docs\demo"
PREP = os.path.join(BASE, "img", "prep")
OUT = os.path.join(BASE, "presentasi-standalone.pptx")

BG      = RGBColor(0x0A, 0x0E, 0x12)
BG2     = RGBColor(0x06, 0x1B, 0x16)
PANEL   = RGBColor(0x12, 0x1A, 0x22)
PANEL2  = RGBColor(0x18, 0x22, 0x2C)
BORDER  = RGBColor(0x24, 0x30, 0x3C)
EMER    = RGBColor(0x10, 0xB9, 0x81)
EMER_L  = RGBColor(0x34, 0xD3, 0x99)
WHITE   = RGBColor(0xF8, 0xFA, 0xFC)
MUTED   = RGBColor(0x94, 0xA3, 0xB8)
DIM     = RGBColor(0x64, 0x74, 0x8B)
DISCORD = RGBColor(0x58, 0x65, 0xF2)
AMBER   = RGBColor(0xF5, 0x9E, 0x0B)
FONT    = "Segoe UI"

SW, SH = 13.333, 7.5
M = 0.8
CW = SW - 2 * M

prs = Presentation()
prs.slide_width = Inches(SW)
prs.slide_height = Inches(SH)


def blank(gradient=False):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    f = s.background.fill
    if gradient:
        f.gradient()
        f.gradient_stops[0].color.rgb = BG
        f.gradient_stops[0].position = 0.0
        f.gradient_stops[1].color.rgb = BG2
        f.gradient_stops[1].position = 1.0
        f.gradient_angle = 45.0
    else:
        f.solid()
        f.fore_color.rgb = BG
    return s


def rect(s, x, y, w, h, fill=None, line=None, radius=0.04, lw=1.0):
    sh = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    try:
        sh.adjustments[0] = radius
    except Exception:
        pass
    if fill is None:
        sh.fill.background()
    else:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill
    if line is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = line
        sh.line.width = Pt(lw)
    sh.shadow.inherit = False
    sh.text_frame.text = ""
    return sh


def text(s, x, y, w, h, paras, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    first = True
    for spec in paras:
        p = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        p.alignment = spec.get("align", align)
        p.line_spacing = spec.get("ls", 1.15)
        if spec.get("space_before"):
            p.space_before = Pt(spec["space_before"])
        if spec.get("space_after"):
            p.space_after = Pt(spec["space_after"])
        runs = spec["runs"] if "runs" in spec else [(spec["t"], spec)]
        for txt, st in runs:
            r = p.add_run()
            r.text = txt
            f = r.font
            f.name = FONT
            f.size = Pt(st.get("size", 12))
            f.bold = st.get("bold", False)
            f.color.rgb = st.get("color", WHITE)
            if st.get("italic"):
                f.italic = True
    return tb


def kicker(s, txt, y=0.52, color=EMER):
    text(s, M, y, CW, 0.3, [{"t": txt.upper(), "size": 11, "bold": True, "color": color}])


def title(s, txt, y=0.86, size=34, w=None, color=WHITE):
    text(s, M, y, w or CW, 1.0, [{"t": txt, "size": size, "bold": True, "color": color, "ls": 1.05}])


def rule(s, y=1.62, w=1.6, color=EMER):
    rect(s, M, y, w, 0.045, fill=color, radius=0.5)


def footer(s, n, note="Standalone · UAS Konsep Pemrograman Web"):
    text(s, M, 7.06, 8.0, 0.25, [{"t": note, "size": 9, "color": DIM}])
    text(s, SW - M - 1.0, 7.06, 1.0, 0.25, [{"t": f"{n:02d} / 10", "size": 9, "color": DIM}], align=PP_ALIGN.RIGHT)


def pic(s, path, x, y, w):
    return s.shapes.add_picture(path, Inches(x), Inches(y), width=Inches(w))


def pic_fit(s, path, x, y, w, h):
    """Tempatkan gambar di dalam kotak w x h tanpa distorsi, rata tengah."""
    from PIL import Image
    iw, ih = Image.open(path).size
    ar = iw / ih
    if w / h > ar:          # kotak lebih lebar -> batasi tinggi
        ph, pw = h, h * ar
    else:                   # batasi lebar
        pw, ph = w, w / ar
    px = x + (w - pw) / 2
    py = y + (h - ph) / 2
    return s.shapes.add_picture(path, Inches(px), Inches(py), width=Inches(pw), height=Inches(ph))


def mark(s, x, y, size=0.42):
    """Logo kotak dengan huruf S."""
    b = rect(s, x, y, size, size, fill=EMER, radius=0.28)
    text(s, x, y + 0.02, size, size - 0.04,
         [{"t": "S", "size": 15, "bold": True, "color": RGBColor(0x05, 0x2B, 0x22), "align": PP_ALIGN.CENTER}],
         anchor=MSO_ANCHOR.MIDDLE)


# ============================================================ 1. COVER
s = blank(gradient=True)
mark(s, M, 0.62, 0.46)
text(s, M + 0.6, 0.66, 5.0, 0.4, [{"t": "STANDALONE", "size": 13, "bold": True, "color": WHITE}])

text(s, M, 2.02, 6.4, 0.3, [{"t": "UAS KONSEP PEMROGRAMAN WEB", "size": 11, "bold": True, "color": EMER}])
text(s, M, 2.42, 6.6, 2.2, [{"t": "Belajar bareng,", "size": 52, "bold": True, "color": WHITE, "ls": 0.98},
                            {"t": "tanpa terpecah.", "size": 52, "bold": True, "color": EMER_L, "ls": 0.98}])
text(s, M, 4.62, 5.9, 1.0, [
    {"t": "Satu aplikasi web untuk menemukan study partner, menjadwalkan sesi, "
          "dan membuka akses voice Discord yang terkontrol.", "size": 14.5, "color": MUTED, "ls": 1.35}])

chips = ["React 19", "Supabase", "Discord API", "Vercel"]
cx = M
for c in chips:
    w = 0.30 + 0.105 * len(c)
    rect(s, cx, 5.86, w, 0.42, fill=PANEL2, line=BORDER, radius=0.3)
    text(s, cx, 5.94, w, 0.26, [{"t": c, "size": 10, "bold": True, "color": MUTED, "align": PP_ALIGN.CENTER}])
    cx += w + 0.16

text(s, M, 6.72, 6.0, 0.4, [{"t": "Naufal  ·  Desember 2026  ·  standalone-pi-pied.vercel.app",
                              "size": 10, "color": DIM}])

# mockup dashboard di kanan
cardx, cardy, cardw = 7.35, 1.55, 5.25
rect(s, cardx - 0.14, cardy - 0.14, cardw + 0.28, 4.05, fill=PANEL, line=BORDER, radius=0.05)
pic(s, os.path.join(PREP, "shot-dashboard.png"), cardx, cardy, cardw)

# ============================================================ 2. MASALAH
s = blank()
kicker(s, "Masalah")
title(s, "Belajar bareng hari ini terpecah di banyak tempat")
rule(s)

stats = [
    ("4", "Aplikasi terpisah", "Chat, kalender, voice call, dan catatan berjalan sendiri-sendiri."),
    ("0", "Jam belajar tercatat", "Tidak ada rekap konsistensi belajar mingguan."),
    ("Bebas", "Akses link voice", "Siapa pun yang memegang link Discord bisa masuk."),
]
cw = (CW - 2 * 0.35) / 3
for i, (val, label, desc) in enumerate(stats):
    x = M + i * (cw + 0.35)
    rect(s, x, 2.05, cw, 2.8, fill=PANEL, line=BORDER, radius=0.05)
    text(s, x + 0.38, 2.32, cw - 0.76, 1.0, [{"t": val, "size": 54, "bold": True, "color": EMER_L}])
    text(s, x + 0.38, 3.42, cw - 0.76, 0.4, [{"t": label, "size": 15, "bold": True, "color": WHITE}])
    text(s, x + 0.38, 3.92, cw - 0.76, 1.3, [{"t": desc, "size": 11.5, "color": MUTED, "ls": 1.4}])

text(s, M, 5.5, CW, 0.6, [
    {"t": "Akibatnya: niat belajar tinggi, tapi konsistensi rendah — dan tidak ada data untuk memperbaikinya.",
     "size": 13, "color": WHITE, "italic": True}])
footer(s, 2)

# ============================================================ 3. AKAR MASALAH
s = blank()
kicker(s, "Akar masalah")
title(s, "Tiga hal yang membuat belajar bareng gagal")
rule(s)

items = [
    ("01", "Partner susah ditemukan",
     "Tidak ada cara mencocokkan orang berdasarkan topik yang sama dan waktu luang yang beririsan."),
    ("02", "Jadwal tidak pernah jadi jadwal",
     "Sesi bergantung pada obrolan grup. Sering batal, terlupa, atau tidak ada yang mencatat."),
    ("03", "Akses voice tanpa kontrol",
     "Channel Discord tidak terhubung ke status kelas maupun keanggotaan, jadi aksesnya bebas."),
]
y = 2.0
for num, head, desc in items:
    rect(s, M, y, CW, 1.42, fill=PANEL, line=BORDER, radius=0.05)
    text(s, M + 0.4, y + 0.42, 0.9, 0.6, [{"t": num, "size": 26, "bold": True, "color": EMER}])
    text(s, M + 1.35, y + 0.3, 3.6, 0.4, [{"t": head, "size": 16, "bold": True, "color": WHITE}])
    text(s, M + 1.35, y + 0.76, CW - 1.9, 0.6, [{"t": desc, "size": 11.5, "color": MUTED, "ls": 1.35}])
    y += 1.62
footer(s, 3)

# ============================================================ 4. SOLUSI
s = blank(gradient=True)
kicker(s, "Solusi")
title(s, "Standalone: satu ruang untuk seluruh siklus belajar")
rule(s)
text(s, M, 1.95, 11.4, 0.5, [
    {"t": "Lima pilar yang saling terhubung — bukan lima aplikasi terpisah.",
     "size": 13, "color": MUTED}])

SCREEN = ["Katalog kursus", "Study partners", "Planner", "Messages · voice", "Learning hours"]
pillars = [
    ("Learn", "Jelajahi katalog kursus dari database."),
    ("Match", "Cocokkan partner lewat topik & waktu."),
    ("Schedule", "Jadwalkan sesi mingguan."),
    ("Connect", "Chat dan masuk voice channel."),
    ("Grow", "Jam belajar & progres tercatat."),
]
cw = (CW - 4 * 0.22) / 5
for i, (head, desc) in enumerate(pillars):
    x = M + i * (cw + 0.22)
    rect(s, x, 2.75, cw, 2.55, fill=PANEL, line=BORDER, radius=0.06)
    rect(s, x, 2.75, cw, 0.075, fill=EMER, radius=0.5)
    text(s, x + 0.28, 3.05, cw - 0.56, 0.3, [{"t": f"0{i+1}", "size": 11, "bold": True, "color": EMER}])
    text(s, x + 0.28, 3.38, cw - 0.56, 0.4, [{"t": head, "size": 17, "bold": True, "color": WHITE}])
    text(s, x + 0.28, 3.86, cw - 0.56, 0.9, [{"t": desc, "size": 11, "color": MUTED, "ls": 1.4}])
    text(s, x + 0.28, 4.92, cw - 0.56, 0.25, [{"t": SCREEN[i].upper(), "size": 8, "bold": True, "color": EMER}])
footer(s, 4)

# ============================================================ 5. ALUR
s = blank()
kicker(s, "Alur sistem")
title(s, "Perjalanan pengguna dalam lima langkah")
rule(s)

steps = [
    ("Daftar", "Email atau Discord, profil dibuat otomatis oleh trigger."),
    ("Profil", "Topik, gaya belajar, lokasi, waktu tersedia."),
    ("Match", "Partner direkomendasikan dari irisan topik & waktu."),
    ("Kelas", "Buka atau ikuti kelas mingguan (kuota 2–50)."),
    ("Voice", "Akses channel Discord dibuka lewat verifikasi."),
]
cw = (CW - 4 * 0.28) / 5
line_y = 3.35
rect(s, M + 0.4, line_y, CW - 0.8, 0.03, fill=BORDER, radius=0.5)
for i, (head, desc) in enumerate(steps):
    x = M + i * (cw + 0.28)
    circ = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x + cw/2 - 0.27), Inches(line_y - 0.25), Inches(0.54), Inches(0.54))
    circ.fill.solid(); circ.fill.fore_color.rgb = EMER
    circ.line.fill.background(); circ.shadow.inherit = False
    text(s, x + cw/2 - 0.27, line_y - 0.2, 0.54, 0.44,
         [{"t": str(i+1), "size": 14, "bold": True, "color": RGBColor(0x05,0x2B,0x22), "align": PP_ALIGN.CENTER}],
         anchor=MSO_ANCHOR.MIDDLE)
    text(s, x, line_y + 0.55, cw, 0.4, [{"t": head, "size": 16, "bold": True, "color": WHITE, "align": PP_ALIGN.CENTER}])
    text(s, x, line_y + 1.02, cw, 1.5, [{"t": desc, "size": 10.5, "color": MUTED, "ls": 1.35, "align": PP_ALIGN.CENTER}])

rect(s, M, 6.05, CW, 0.72, fill=PANEL, line=BORDER, radius=0.08)
text(s, M + 0.35, 6.2, CW - 0.7, 0.4, [
    {"runs": [("Verifikasi akses: ", {"size": 11.5, "bold": True, "color": EMER}),
              ("login Supabase · Discord tertaut · ID cocok · punya kelas yang sedang berjalan",
               {"size": 11.5, "color": MUTED})]}])
footer(s, 5)

# ============================================================ 6. ARSITEKTUR
s = blank()
kicker(s, "Arsitektur")
title(s, "Tiga lapisan, tanpa server yang harus hidup terus")
rule(s)

layers = [
    ("CLIENT", "React 19 · Vite 6 · TypeScript · Tailwind v4",
     "Deploy statis di Vercel — halaman / , /login , /app"),
    ("API", "Vercel Functions · /api/health · /api/voice/*",
     "REST stateless ke Discord API — tanpa gateway/websocket"),
    ("DATA", "Supabase Postgres + Auth + Row Level Security",
     "Tabel courses, classes, class_members, study_sessions, messages"),
]
y = 2.0
for i, (tag, main, sub) in enumerate(layers):
    rect(s, M, y, CW, 1.28, fill=PANEL, line=BORDER, radius=0.05)
    rect(s, M, y, 0.09, 1.28, fill=EMER if i == 0 else (DISCORD if i == 1 else AMBER), radius=0.5)
    text(s, M + 0.42, y + 0.2, 1.6, 0.3, [{"t": tag, "size": 10.5, "bold": True, "color": EMER if i == 0 else (DISCORD if i == 1 else AMBER)}])
    text(s, M + 0.42, y + 0.52, 5.3, 0.4, [{"t": main, "size": 14, "bold": True, "color": WHITE}])
    text(s, M + 6.0, y + 0.52, CW - 6.5, 0.5, [{"t": sub, "size": 10.5, "color": MUTED, "ls": 1.3}])
    if i < 2:
        text(s, M + 0.9, y + 1.28, 0.4, 0.3, [{"t": "▼", "size": 10, "color": DIM}])
    y += 1.55

text(s, M, 6.72, CW, 0.3, [
    {"t": "Konsekuensi: seluruh sistem muat di paket gratis — tidak ada proses yang harus menyala 24 jam.",
     "size": 11, "color": EMER_L, "italic": True}])
footer(s, 6)

# ============================================================ 7. TAMPILAN
s = blank()
kicker(s, "Tampilan aplikasi")
title(s, "Antarmuka yang benar-benar dipakai")
rule(s)

shots = [
    ("shot-dashboard.png", "Dashboard", "Sapaan, kelas berjalan, jam belajar, dan katalog kursus."),
    ("shot-partners.png", "Study Partners", "Rekomendasi partner berdasarkan topik dan waktu."),
    ("shot-courses.png", "Courses & Voice", "Kelas mingguan dengan tombol Join voice."),
]
cw = (CW - 2 * 0.3) / 3
for i, (fn, head, desc) in enumerate(shots):
    x = M + i * (cw + 0.3)
    rect(s, x, 1.95, cw, 4.35, fill=PANEL, line=BORDER, radius=0.05)
    # bar jendela
    rect(s, x + 0.18, 2.13, cw - 0.36, 0.3, fill=PANEL2, radius=0.2)
    for j, col in enumerate([RGBColor(0xEF,0x44,0x44), RGBColor(0xF5,0x9E,0x0B), RGBColor(0x22,0xC5,0x5E)]):
        d = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x + 0.3 + j*0.17), Inches(2.24), Inches(0.085), Inches(0.085))
        d.fill.solid(); d.fill.fore_color.rgb = col; d.line.fill.background(); d.shadow.inherit = False
    pic_fit(s, os.path.join(PREP, fn), x + 0.18, 2.56, cw - 0.36, 2.72)
    text(s, x + 0.22, 5.46, cw - 0.44, 0.35, [{"t": head, "size": 13.5, "bold": True, "color": WHITE}])
    text(s, x + 0.22, 5.82, cw - 0.44, 0.42, [{"t": desc, "size": 10, "color": MUTED, "ls": 1.3}])
footer(s, 7)

# ============================================================ 8. KONTROL VOICE
s = blank(gradient=True)
kicker(s, "Kontrol akses", color=DISCORD)
title(s, "Voice Discord yang tidak bisa dipakai sembarangan")
rule(s, color=DISCORD)

checks = [
    ("Login Supabase", "Akses hanya untuk pengguna yang benar-benar masuk."),
    ("Discord tertaut", "Profil harus punya Discord ID hasil OAuth atau input manual."),
    ("ID harus cocok", "Akses hanya bisa dibuka untuk akun Discord milik sendiri."),
    ("Kelas sedang berjalan", "Wajib punya kelas aktif; tanpa itu ditolak 403."),
]
y = 2.0
for i, (head, desc) in enumerate(checks):
    rect(s, M, y, 6.55, 0.92, fill=PANEL, line=BORDER, radius=0.06)
    tick = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(M + 0.26), Inches(y + 0.28), Inches(0.34), Inches(0.34))
    tick.fill.solid(); tick.fill.fore_color.rgb = DISCORD; tick.line.fill.background(); tick.shadow.inherit = False
    text(s, M + 0.26, y + 0.31, 0.34, 0.28, [{"t": "✓", "size": 11, "bold": True, "color": WHITE, "align": PP_ALIGN.CENTER}])
    text(s, M + 0.78, y + 0.17, 5.5, 0.3, [{"t": head, "size": 13, "bold": True, "color": WHITE}])
    text(s, M + 0.78, y + 0.49, 5.5, 0.32, [{"t": desc, "size": 10, "color": MUTED}])
    y += 1.04

pic_fit(s, os.path.join(PREP, "shot-settings.png"), 7.55, 2.0, 5.0, 3.95)

rect(s, M, 6.35, CW, 0.62, fill=PANEL2, line=BORDER, radius=0.1)
text(s, M + 0.3, 6.47, CW - 0.6, 0.4, [
    {"runs": [("Role Standalone Voice  ·  berlaku 120 menit  ·  dicabut otomatis oleh sweep",
               {"size": 11.5, "bold": True, "color": EMER_L})]}])
footer(s, 8)

# ============================================================ 9. VALIDASI
s = blank()
kicker(s, "Validasi")
title(s, "Sudah diuji, bukan hanya dibangun")
rule(s)

vals = [
    ("10/10", "Langkah pengguna baru", "Daftar → dashboard → profil → partner → kelas → voice."),
    ("13", "Uji endpoint API", "Health, join, leave, status, sweep, dan jalur error."),
    ("0", "Error console", "Enam halaman diuji tanpa error di browser."),
    ("0", "Error build & lint", "TypeScript strict, build produksi bersih."),
]
cw = (CW - 3 * 0.28) / 4
for i, (val, head, desc) in enumerate(vals):
    x = M + i * (cw + 0.28)
    rect(s, x, 1.95, cw, 2.25, fill=PANEL, line=BORDER, radius=0.06)
    text(s, x + 0.3, 2.15, cw - 0.6, 0.7, [{"t": val, "size": 32, "bold": True, "color": EMER_L}])
    text(s, x + 0.3, 2.88, cw - 0.6, 0.4, [{"t": head, "size": 11.5, "bold": True, "color": WHITE}])
    text(s, x + 0.3, 3.25, cw - 0.6, 0.85, [{"t": desc, "size": 9.5, "color": MUTED, "ls": 1.3}])

rect(s, M, 4.5, 7.4, 1.95, fill=PANEL, line=BORDER, radius=0.05)
text(s, M + 0.35, 4.68, 6.7, 0.3, [{"t": "Bukti teknis", "size": 11, "bold": True, "color": EMER}])
proof = [
    "Situs live: standalone-pi-pied.vercel.app — / , /login , /app semuanya 200",
    "Backend: bot Standalone#8214 tersambung, 3 channel voice terpetakan",
    "Keamanan: RLS aktif; endpoint menolak 401 / 403 / 404 sesuai aturan",
]
yy = 5.02
for p_ in proof:
    text(s, M + 0.35, yy, 6.7, 0.3, [{"t": "•  " + p_, "size": 10, "color": MUTED}])
    yy += 0.4

rect(s, 8.55, 4.5, CW - 7.75, 1.95, fill=PANEL, line=BORDER, radius=0.05)
text(s, 8.85, 4.68, 3.4, 0.3, [{"t": "Repositori", "size": 11, "bold": True, "color": EMER}])
text(s, 8.85, 5.05, 3.6, 0.9, [
    {"t": "github.com/muharriel06/standalone", "size": 10.5, "color": WHITE},
    {"t": "Branch main = versi final", "size": 9.5, "color": MUTED}])
footer(s, 9)

# ============================================================ 10. PENUTUP
s = blank(gradient=True)
mark(s, M, 1.15, 0.5)
text(s, M, 2.05, 9.0, 1.5, [
    {"t": "Belajar lebih konsisten", "size": 33, "bold": True, "color": WHITE, "ls": 1.05},
    {"t": "kalau semua ada di satu tempat.", "size": 33, "bold": True, "color": EMER_L, "ls": 1.05}])
text(s, M, 3.72, 7.6, 0.6, [
    {"t": "Standalone menghubungkan partner, jadwal, progres, dan voice Discord "
          "dalam satu aplikasi web yang ringan dan aman.", "size": 13, "color": MUTED, "ls": 1.4}])

nexts = [("Notifikasi sesi", "Pengingat otomatis sebelum kelas dimulai."),
         ("Matchmaking lebih kaya", "Bobot lokasi, gaya belajar, dan riwayat sesi."),
         ("Mode mobile", "Akses cepat dari ponsel untuk join voice.")]
y = 4.85
for head, desc in nexts:
    rect(s, M, y, 6.6, 0.66, fill=PANEL, line=BORDER, radius=0.1)
    text(s, M + 0.28, y + 0.1, 6.0, 0.25, [{"t": head, "size": 11.5, "bold": True, "color": WHITE}])
    text(s, M + 0.28, y + 0.35, 6.0, 0.25, [{"t": desc, "size": 9.5, "color": MUTED}])
    y += 0.76

rect(s, 7.95, 4.85, 4.6, 1.9, fill=PANEL, line=BORDER, radius=0.06)
text(s, 8.25, 5.02, 4.0, 0.3, [{"t": "COBA SEKARANG", "size": 10, "bold": True, "color": EMER}])
text(s, 8.25, 5.38, 4.0, 0.9, [
    {"t": "standalone-pi-pied.vercel.app", "size": 14, "bold": True, "color": WHITE},
    {"t": "Terima kasih.", "size": 11, "color": MUTED}])
text(s, M, 7.06, 8.0, 0.25, [{"t": "Standalone · UAS Konsep Pemrograman Web · Naufal", "size": 9, "color": DIM}])
text(s, SW - M - 1.0, 7.06, 1.0, 0.25, [{"t": "10 / 10", "size": 9, "color": DIM}], align=PP_ALIGN.RIGHT)

prs.save(OUT)
print("tersimpan:", OUT, "|", len(prs.slides.__iter__.__self__._sldIdLst), "slide")
