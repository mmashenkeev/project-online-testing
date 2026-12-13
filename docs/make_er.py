"""ER-диаграмма схемы базы данных системы тестирования."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1680, 1180
BG = (255, 255, 255)
INK = (23, 22, 15)
MUTED = (110, 106, 96)
LINE = (47, 93, 80)
HEAD = (238, 242, 239)

REG = "/System/Library/Fonts/Supplemental/Arial.ttf"
BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
f_head = ImageFont.truetype(BOLD, 30)
f_field = ImageFont.truetype(REG, 25)
f_key = ImageFont.truetype(BOLD, 25)
f_note = ImageFont.truetype(REG, 23)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

ROW = 38
HEAD_H = 62

tables = {
    "users": {
        "x": 40, "y": 50, "w": 460,
        "fields": [
            ("id", "INTEGER, PK", False),
            ("name", "TEXT", False),
            ("email", "TEXT, UNIQUE", False),
            ("password_hash", "TEXT", False),
            ("role", "TEXT ('student' | 'admin')", False),
            ("created_at", "TEXT", False),
        ],
    },
    "quizzes": {
        "x": 660, "y": 50, "w": 480,
        "fields": [
            ("id", "INTEGER, PK", False),
            ("author_id", "FK → users", True),
            ("title", "TEXT", False),
            ("description", "TEXT", False),
            ("time_limit", "INTEGER, минуты", False),
            ("published", "INTEGER (0 | 1)", False),
            ("created_at", "TEXT", False),
        ],
    },
    "attempts": {
        "x": 40, "y": 460, "w": 460,
        "fields": [
            ("id", "INTEGER, PK", False),
            ("quiz_id", "FK → quizzes", True),
            ("user_id", "FK → users", True),
            ("max_score", "INTEGER", False),
            ("score", "INTEGER, NULL", False),
            ("started_at", "TEXT", False),
            ("finished_at", "TEXT, NULL", False),
        ],
    },
    "questions": {
        "x": 660, "y": 460, "w": 480,
        "fields": [
            ("id", "INTEGER, PK", False),
            ("quiz_id", "FK → quizzes", True),
            ("text", "TEXT", False),
            ("type", "TEXT ('single' | 'multiple')", False),
            ("points", "INTEGER", False),
            ("position", "INTEGER", False),
        ],
    },
    "options": {
        "x": 1240, "y": 460, "w": 400,
        "fields": [
            ("id", "INTEGER, PK", False),
            ("question_id", "FK → questions", True),
            ("text", "TEXT", False),
            ("is_correct", "INTEGER (0 | 1)", False),
            ("position", "INTEGER", False),
        ],
    },
    "answers": {
        "x": 40, "y": 880, "w": 460,
        "fields": [
            ("id", "INTEGER, PK", False),
            ("attempt_id", "FK → attempts", True),
            ("question_id", "FK → questions", True),
            ("selected", "TEXT (id вариантов)", False),
            ("is_correct", "INTEGER (0 | 1)", False),
        ],
    },
}

boxes = {}
for name, t in tables.items():
    h = HEAD_H + ROW * len(t["fields"])
    t["h"] = h
    boxes[name] = (t["x"], t["y"], t["x"] + t["w"], t["y"] + h)

for name, t in tables.items():
    x, y, w, h = t["x"], t["y"], t["w"], t["h"]
    d.rounded_rectangle([x, y, x + w, y + h], radius=14, fill=(253, 253, 251), outline=LINE, width=2)
    d.rounded_rectangle([x, y, x + w, y + HEAD_H], radius=14, fill=HEAD, outline=LINE, width=2)
    d.rectangle([x, y + HEAD_H - 14, x + w, y + HEAD_H], fill=HEAD)
    d.text((x + 20, y + 17), name, font=f_head, fill=INK)

    for i, (field, note, is_fk) in enumerate(t["fields"]):
        fy = y + HEAD_H + i * ROW + 8
        d.text((x + 20, fy), field, font=f_key if is_fk else f_field, fill=INK)
        note_w = d.textlength(note, font=f_note)
        d.text((x + w - 20 - note_w, fy + 2), note, font=f_note, fill=MUTED)
        if i < len(t["fields"]) - 1:
            d.line([x + 14, y + HEAD_H + (i + 1) * ROW, x + w - 14, y + HEAD_H + (i + 1) * ROW],
                   fill=(234, 231, 222), width=1)


def connect(p1, p2, label, offset=(0, 0)):
    d.line([p1, p2], fill=LINE, width=2)
    for p in (p1, p2):
        d.ellipse([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7], fill=BG, outline=LINE, width=2)
    mx = (p1[0] + p2[0]) / 2 + offset[0]
    my = (p1[1] + p2[1]) / 2 + offset[1]
    tw = d.textlength(label, font=f_note)
    d.rectangle([mx - tw / 2 - 8, my - 16, mx + tw / 2 + 8, my + 16], fill=BG)
    d.text((mx - tw / 2, my - 12), label, font=f_note, fill=LINE)


u = boxes["users"]
a = boxes["attempts"]
ans = boxes["answers"]
q = boxes["quizzes"]
qs = boxes["questions"]
o = boxes["options"]

connect((u[2], u[1] + 160), (q[0], q[1] + 160), "1 : N")            # users → quizzes.author_id
connect((u[0] + 150, u[3]), (a[0] + 150, a[1]), "1 : N")           # users → attempts.user_id
connect((q[0], q[1] + 300), (a[2], a[1] + 10), "1 : N", (0, -8))   # quizzes → attempts.quiz_id
connect((q[0] + 240, q[3]), (qs[0] + 240, qs[1]), "1 : N")         # quizzes → questions.quiz_id
connect((qs[2], qs[1] + 160), (o[0], o[1] + 160), "1 : N")         # questions → options
connect((a[0] + 230, a[3]), (ans[0] + 230, ans[1]), "1 : N")       # attempts → answers
connect((qs[0], qs[3] - 34), (ans[2], ans[1] + 60), "1 : N", (0, 0))    # questions → answers

img.save("docs/screenshots/er.png")
print("ok")
