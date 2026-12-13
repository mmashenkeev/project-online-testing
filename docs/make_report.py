"""Сборка отчёта по проекту «Система онлайн-тестирования» в .docx."""
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from PIL import Image
import os

OUT = "docs/Отчет_онлайн-тестирование.docx"
SHOTS = "docs/screenshots"
FONT = "Times New Roman"

doc = Document()

sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin, sec.right_margin = Cm(3), Cm(1.5)
sec.top_margin, sec.bottom_margin = Cm(2), Cm(2)
sec.different_first_page_header_footer = True


def set_fonts(run_or_style, name=FONT):
    el = run_or_style._element if hasattr(run_or_style, "_element") else run_or_style
    rPr = el.get_or_add_rPr()
    rFonts = rPr.get_or_add_rFonts()
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), name)
    for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        if rFonts.get(qn(attr)) is not None:
            del rFonts.attrib[qn(attr)]
    lang = OxmlElement("w:lang")
    lang.set(qn("w:val"), "ru-RU")
    rPr.append(lang)


def style_font(style, size=14, bold=False):
    style.font.name = FONT
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = RGBColor(0, 0, 0)
    set_fonts(style.element)


normal = doc.styles["Normal"]
style_font(normal)
pf = normal.paragraph_format
pf.line_spacing_rule = WD_LINE_SPACING.ONE_POINT_FIVE
pf.first_line_indent = Cm(1.25)
pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
pf.space_before = Pt(0)
pf.space_after = Pt(0)

h1 = doc.styles["Heading 1"]
style_font(h1, 14, True)
h1.paragraph_format.first_line_indent = Cm(0)
h1.paragraph_format.space_before = Pt(14)
h1.paragraph_format.space_after = Pt(6)
h1.paragraph_format.keep_with_next = True
h1.paragraph_format.line_spacing_rule = WD_LINE_SPACING.ONE_POINT_FIVE
h1.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT

cap = doc.styles["Caption"]
style_font(cap, 12)
cap.font.italic = False
cap.paragraph_format.first_line_indent = Cm(0)
cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
cap.paragraph_format.space_before = Pt(4)
cap.paragraph_format.space_after = Pt(12)
cap.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
cap.paragraph_format.keep_with_next = False


def para(text="", align=None, indent=True, size=None, bold=False,
         space_after=0, space_before=0, italic=False):
    p = doc.add_paragraph()
    if not indent:
        p.paragraph_format.first_line_indent = Cm(0)
    if align is not None:
        p.paragraph_format.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(space_before)
    if text:
        run = p.add_run(text)
        run.bold = bold
        run.italic = italic
        set_fonts(run)
        if size:
            run.font.size = Pt(size)
    return p


def bullet(text, size=14):
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.left_indent = Cm(1.25)
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    run = p.add_run("— ")
    set_fonts(run)
    run.font.size = Pt(size)
    run2 = p.add_run(text)
    set_fonts(run2)
    run2.font.size = Pt(size)
    return p


def table_caption(text):
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    p.paragraph_format.keep_with_next = True
    run = p.add_run(text)
    run.font.size = Pt(12)
    set_fonts(run)


def table(headers, rows, widths):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    tblPr = t._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblPr.append(layout)
    tblW = OxmlElement("w:tblW")
    tblW.set(qn("w:type"), "pct")
    tblW.set(qn("w:w"), "5000")
    tblPr.append(tblW)
    for i, width in enumerate(widths):
        t.columns[i].width = Cm(width)
    t._tbl.tblPr.append(OxmlElement("w:tblHeader"))

    for i, htext in enumerate(headers):
        cell = t.rows[0].cells[i]
        cell.width = Cm(widths[i])
        cell.text = ""
        p = cell.paragraphs[0]
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = p.add_run(htext)
        run.bold = True
        run.font.size = Pt(10.5)
        set_fonts(run)
        tcPr = cell._tc.get_or_add_tcPr()
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:fill"), "D9D9D9")
        tcPr.append(shd)

    for row in rows:
        cells = t.add_row().cells
        trPr = cells[0]._tc.getparent().get_or_add_trPr()
        trPr.append(OxmlElement("w:cantSplit"))
        for i, value in enumerate(row):
            cells[i].width = Cm(widths[i])
            p = cells[i].paragraphs[0]
            p.paragraph_format.first_line_indent = Cm(0)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
            run = p.add_run(str(value))
            run.font.size = Pt(10.5)
            set_fonts(run)
    doc.add_paragraph().paragraph_format.space_after = Pt(6)
    return t


figure_no = 0


def heading(text):
    p = doc.add_heading(text, level=1)
    for run in p.runs:
        run.font.name = FONT
        run.font.size = Pt(14)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0, 0, 0)
        set_fonts(run)
    return p


def figure(filename, width_cm, caption, max_h_cm=9.2):
    global figure_no
    figure_no += 1
    path = os.path.join(SHOTS, filename)
    with Image.open(path) as im:
        ratio = im.height / im.width
    width_cm = min(width_cm, max_h_cm / ratio)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Cm(width_cm))
    c = doc.add_paragraph(style="Caption")
    run = c.add_run(f"Рисунок {figure_no} — {caption}")
    set_fonts(run)
    run.font.size = Pt(12)


def add_hyperlink(paragraph, text, url):
    part = paragraph.part
    r_id = part.relate_to(url, RT.HYPERLINK, is_external=True)
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), r_id)
    run = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    rFonts = OxmlElement("w:rFonts")
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), FONT)
    rPr.append(rFonts)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), "28")
    rPr.append(sz)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "0563C1")
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    rPr.append(color)
    rPr.append(underline)
    run.append(rPr)
    t = OxmlElement("w:t")
    t.text = text
    run.append(t)
    link.append(run)
    paragraph._p.append(link)
    return link


def page_number_footer():
    footer = sec.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    run = p.add_run()
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "end")
    run._r.append(fld1)
    run._r.append(instr)
    run._r.append(fld2)
    run.font.size = Pt(10)
    set_fonts(run)


page_number_footer()

# ---------- титульный лист ----------
def centered(text, size=14, bold=False, before=0, after=0, underline=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    run = p.add_run(text)
    run.bold = bold
    run.underline = underline
    run.font.size = Pt(size)
    set_fonts(run)
    return p


def right(text, size=12, before=0, after=0, underline=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    run = p.add_run(text)
    run.underline = underline
    run.font.size = Pt(size)
    set_fonts(run)
    return p


centered("МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РЕСПУБЛИКИ", 12, True)
centered("КАЗАХСТАН", 12, True)
centered("Казахский агротехнический исследовательский университет имени С. Сейфуллина", 10.5, True, underline=True)
centered("Кафедра «Компьютерные науки»", 12, True, underline=True)

centered("КУРСОВАЯ РАБОТА", 15, True, before=90)
centered("по дисциплине «Проектирование БД SQL»", 12, True, before=6)

centered("Тема:", 12, True, before=44)
centered("«Система онлайн-тестирования с автоматической проверкой»", 14, True, before=8)

right("Выполнил: студент 3 курса группа 06-057-24-13", 12, before=96)
right("Ф.И.О. Машенкеев Мадияр", 12)
right("Проверил(а): ", 12, after=60)

centered("Астана, 2026", 12, before=40)

doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------- 1 Введение ----------
heading("1 Введение")
para("Проверка знаний вручную занимает много времени: преподавателю нужно собрать "
     "ответы, сверить их с ключом и посчитать баллы. При большом числе студентов "
     "такая работа повторяется и легко приводит к ошибкам. Система онлайн-тестирования "
     "переносит эту работу на сервер: студент отвечает на вопросы в браузере, "
     "а результат получает сразу после отправки.")
para("Цель проекта — разработать веб-приложение для проведения тестов "
     "с автоматической проверкой ответов. Для достижения цели решены задачи:")
bullet("спроектирована база данных из шести связанных таблиц;")
bullet("реализован REST API с регистрацией, входом и разграничением прав;")
bullet("создан адаптивный интерфейс: вход, каталог, прохождение теста, результат, "
       "конструктор теста и страница администратора;")
bullet("написана автоматическая проверка ответов с подсчётом баллов;")
bullet("добавлена серверная валидация данных и проверены коды ответов API.")

# ---------- 2 Постановка задачи ----------
heading("2 Постановка задачи")
para("Преподаватель создаёт тест: название, описание, время прохождения и список "
     "вопросов. У вопроса есть текст, тип (один или несколько верных вариантов), "
     "цена в баллах и от двух до шести вариантов ответа. Опубликованный тест "
     "появляется в каталоге, черновик видит только преподаватель.")
para("Студент регистрируется, выбирает тест и отвечает на вопросы. После отправки "
     "сервер сам сравнивает выбранные варианты с верными и считает баллы. Студент "
     "видит результат и разбор: где он ошибся и какой вариант был верным. "
     "Предусмотрены две роли: студент работает только со своими попытками, "
     "преподаватель управляет тестами, пользователями и видит все результаты. "
     "Сервер возвращает коды 200, 201, 400, 401, 403 и 404.")

# ---------- 3 База данных ----------
heading("3 Проектирование базы данных")
para("Данные хранятся в СУБД SQLite. Схема содержит шесть таблиц: users (учётные "
     "записи), quizzes (тесты), questions (вопросы), options (варианты ответа), "
     "attempts (попытки прохождения) и answers (ответы студента). Связи показаны "
     "на рисунке 1.")
figure("er.png", 15.5, "Схема базы данных (ER-диаграмма)", max_h_cm=9.8)
para("Тест принадлежит преподавателю, вопрос — тесту, вариант — вопросу. Попытка "
     "связывает студента и тест, а таблица answers хранит выбранные варианты и "
     "признак верного ответа. Такая структура позволяет пересчитать результат "
     "и показать разбор без повторного запроса к клиенту.")
para("Ссылочная целостность включена (PRAGMA foreign_keys = ON). При удалении теста "
     "каскадно удаляются его вопросы, варианты и попытки; при удалении пользователя — "
     "его попытки и созданные тесты. Уникальность e-mail и пары «попытка — вопрос» "
     "задана ограничением UNIQUE, допустимые роли и типы вопросов — ограничением CHECK.")

# ---------- 4 Архитектура ----------
heading("4 Архитектура и API")
para("Приложение построено по клиент-серверной схеме. Сервер на Node.js с фреймворком "
     "Express отдаёт REST API по префиксу /api и статические файлы интерфейса. "
     "Данные лежат в файле SQLite, доступ идёт через встроенный модуль node:sqlite. "
     "Клиент написан на HTML, CSS и JavaScript без сторонних библиотек и сборки.")
para("Код разделён по ответственности: server.js запускает сервер, db.js создаёт схему "
     "и демонстрационные данные, lib/auth.js отвечает за пароли и токены, "
     "lib/validate.js — за проверку данных, lib/middleware.js — за доступ по ролям, "
     "каталог routes содержит маршруты API. После входа сервер выдаёт JWT, и клиент "
     "передаёт его в заголовке Authorization. Основные методы приведены в таблице 1.")
table_caption("Таблица 1 — Основные методы API")
table(
    ["Метод и путь", "Назначение", "Коды"],
    [
        ["POST /api/auth/register", "Регистрация пользователя", "201, 400"],
        ["POST /api/auth/login", "Вход, выдача токена", "200, 400, 401"],
        ["GET /api/quizzes", "Каталог тестов с поиском", "200, 401"],
        ["GET /api/quizzes/:id", "Тест с вопросами", "200, 401, 404"],
        ["POST, PUT, DELETE /api/quizzes/:id", "Управление тестом (админ)", "200, 201, 400, 403, 404"],
        ["POST /api/attempts", "Начать попытку", "201, 400, 404"],
        ["POST /api/attempts/:id/submit", "Сдать ответы и получить баллы", "200, 400, 404"],
        ["GET /api/attempts/:id", "Разбор попытки", "200, 400, 404"],
        ["GET /api/users, PATCH /api/users/:id/role", "Пользователи и роли (админ)", "200, 400, 403, 404"],
    ],
    [5.6, 6.6, 4.3],
)

# ---------- 5 Интерфейс ----------
heading("5 Реализация интерфейса")
para("Оформление построено на принципе минимализма: светлый фон, один акцентный "
     "цвет, тонкие разделители и крупные заголовки с засечками. Статус вопроса виден "
     "по цвету рамки, а результат — по проценту в круге. Все страницы адаптивны "
     "и работают на телефоне от 360 пикселей.")
para("Страница входа объединяет две формы: вход и регистрация. Они переключаются без "
     "перезагрузки, а ошибки появляются под нужными полями. Каталог выводит карточки "
     "тестов с числом вопросов, суммой баллов и временем, а также таблицу моих "
     "результатов с отметкой лучшего балла (рисунок 2).")
figure("r_catalog.png", 13.0, "Каталог тестов и мои результаты", max_h_cm=8.6)
para("Прохождение теста — отдельная страница: вопросы идут по порядку, у каждого "
     "показаны баллы и тип, сверху виден прогресс, снизу — таймер и кнопка "
     "завершения (рисунок 3). Перед отправкой клиент предупреждает о вопросах "
     "без ответа, а по истечении времени отправляет ответы сам.")
figure("r_quiz.png", 13.0, "Прохождение теста с прогрессом и таймером", max_h_cm=8.6)
para("После проверки открывается страница результата: баллы, процент, вердикт "
     "и разбор каждого вопроса. Верные варианты выделены зелёным, ошибочный выбор — "
     "красным, у нескольких ответов видно, какие варианты пропущены.")

# ---------- 6 Проверка, роли, безопасность ----------
heading("6 Автоматическая проверка, роли и безопасность")
para("Проверка выполняется на сервере. Из присланных вариантов отбрасываются те, "
     "которых нет у вопроса, затем набор выбранных сравнивается с набором верных. "
     "Вопрос с несколькими ответами засчитывается только целиком. Баллы и время "
     "завершения записываются в attempts, ответы — в answers, а повторная отправка "
     "завершённой попытки возвращает 400.")
para("Страница администратора доступна только роли admin (рисунок 4). На ней "
     "перечислены пользователи с числом попыток, роль меняется прямо в таблице, "
     "лишний аккаунт удаляется вместе с его данными. Ниже показаны все попытки "
     "студентов с разбором. Свою роль изменить нельзя.")
figure("r_admin.png", 12.6, "Управление пользователями и все попытки", max_h_cm=8.2)
para("Пароли хранятся только в виде хеша scrypt с индивидуальной солью, сравнение "
     "идёт через timingSafeEqual. Токен подписан алгоритмом HS256 и действует семь "
     "дней. Верные ответы не отдаются студенту до завершения теста, чужая попытка "
     "возвращает 404. Все данные повторно проверяются на сервере, размер JSON-тела "
     "ограничен 200 КБ.")
para("Основные сценарии проверены через curl и в браузере, результаты собраны "
     "в таблице 2.")
table_caption("Таблица 2 — Результаты проверки основных сценариев")
table(
    ["Проверка", "Ожидаемый результат", "Факт"],
    [
        ["Регистрация с корректными данными", "201 и токен", "201, токен выдан"],
        ["Регистрация с коротким паролем", "400 и текст ошибки", "400, поле password"],
        ["Вход с неверным паролем", "401", "401"],
        ["Создание теста без вопросов", "400", "400, поле questions"],
        ["Создание теста студентом", "403", "403"],
        ["Прохождение теста на все верные ответы", "5 из 5 баллов", "5 из 5, 100 %"],
        ["Повторная отправка попытки", "400", "400, попытка завершена"],
        ["Черновик для студента", "404", "404"],
    ],
    [7.2, 4.4, 4.9],
)

# ---------- 7 Заключение ----------
heading("7 Заключение")
para("В ходе работы разработана система онлайн-тестирования с автоматической "
     "проверкой. Она хранит данные в шести связанных таблицах, предоставляет REST API "
     "с авторизацией и ролями, проверяет ответы на сервере и показывает разбор "
     "ошибок. Поставленные задачи выполнены, цель проекта достигнута.")
para("Дальнейшее развитие: банк вопросов с перемешиванием вариантов, ограничение "
     "числа попыток и выгрузка результатов в таблицу.")
para("Исходный код проекта размещён в открытом репозитории GitHub: ")
add_hyperlink(doc.paragraphs[-1], "https://github.com/mmashenkeev/project-online-testing",
              "https://github.com/mmashenkeev/project-online-testing")

# ---------- Источники ----------
heading("Список использованных источников")
for i, item in enumerate([
    "Node.js. Документация. — URL: https://nodejs.org/docs (13.12.2026).",
    "Express.js. Документация. — URL: https://expressjs.com (13.12.2026).",
    "SQLite. Документация. — URL: https://sqlite.org/docs.html (13.12.2026).",
    "MDN Web Docs. — URL: https://developer.mozilla.org (13.12.2026).",
    "RFC 7519. JSON Web Token. — URL: https://www.rfc-editor.org/rfc/rfc7519 (13.12.2026).",
], start=1):
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Cm(1.25)
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(f"{i}. {item}")
    r.font.size = Pt(12)
    set_fonts(r)

doc.save(OUT)
print("saved", OUT)
