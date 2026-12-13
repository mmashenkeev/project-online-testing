import './env.js';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './lib/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(process.env.DB_PATH || path.join(dataDir, 'app.db'));

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quizzes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    author_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    time_limit  INTEGER NOT NULL DEFAULT 0,
    published   INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS questions (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id  INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    text     TEXT    NOT NULL,
    type     TEXT    NOT NULL DEFAULT 'single' CHECK (type IN ('single', 'multiple')),
    points   INTEGER NOT NULL DEFAULT 1 CHECK (points BETWEEN 1 AND 10),
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS options (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    text        TEXT    NOT NULL,
    is_correct  INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
    position    INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS attempts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id     INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    max_score   INTEGER NOT NULL DEFAULT 0,
    score       INTEGER,
    started_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    finished_at TEXT
  );

  CREATE TABLE IF NOT EXISTS answers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id  INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected    TEXT    NOT NULL DEFAULT '',
    is_correct  INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
    UNIQUE (attempt_id, question_id)
  );

  CREATE INDEX IF NOT EXISTS idx_questions_quiz ON questions(quiz_id);
  CREATE INDEX IF NOT EXISTS idx_options_question ON options(question_id);
  CREATE INDEX IF NOT EXISTS idx_attempts_quiz  ON attempts(quiz_id);
  CREATE INDEX IF NOT EXISTS idx_attempts_user  ON attempts(user_id);
`);

const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;

if (count === 0) {
  const addUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  );
  const admin = addUser.run('Преподаватель', 'admin@quiz.local', hashPassword('admin123'), 'admin');
  const demo = addUser.run('Демо Студент', 'demo@quiz.local', hashPassword('demo1234'), 'student');

  const addQuiz = db.prepare(`
    INSERT INTO quizzes (author_id, title, description, time_limit, published)
    VALUES (?, ?, ?, ?, ?)
  `);
  const addQuestion = db.prepare(`
    INSERT INTO questions (quiz_id, text, type, points, position) VALUES (?, ?, ?, ?, ?)
  `);
  const addOption = db.prepare(
    'INSERT INTO options (question_id, text, is_correct, position) VALUES (?, ?, ?, ?)'
  );

  const fill = (quizId, questions) => questions.forEach((q, qi) => {
    const question = addQuestion.run(quizId, q.text, q.type ?? 'single', q.points ?? 1, qi);
    q.options.forEach(([text, correct], oi) => {
      addOption.run(question.lastInsertRowid, text, correct ? 1 : 0, oi);
    });
  });

  const js = addQuiz.run(
    admin.lastInsertRowid,
    'Основы JavaScript',
    'Проверка базовых знаний языка: типы данных, функции, массивы и области видимости.',
    10,
    1
  );
  fill(js.lastInsertRowid, [
    {
      text: 'Каким оператором объявляется переменная, значение которой не меняется?',
      options: [['var', false], ['let', false], ['const', true], ['static', false]],
    },
    {
      text: 'Что вернёт выражение typeof null?',
      options: [['"null"', false], ['"object"', true], ['"undefined"', false], ['"number"', false]],
    },
    {
      text: 'Выберите методы массива, которые не меняют исходный массив.',
      type: 'multiple',
      points: 2,
      options: [['map', true], ['filter', true], ['push', false], ['splice', false]],
    },
    {
      text: 'Какой результат вернёт 2 + "2"?',
      options: [['4', false], ['"22"', true], ['NaN', false], ['Ошибка', false]],
    },
    {
      text: 'Что делает метод JSON.parse?',
      options: [
        ['Преобразует строку JSON в объект', true],
        ['Преобразует объект в строку JSON', false],
        ['Проверяет синтаксис файла', false],
        ['Загружает данные с сервера', false],
      ],
    },
  ]);

  const sql = addQuiz.run(
    admin.lastInsertRowid,
    'Базы данных и SQL',
    'Связи между таблицами, ключи и основные операторы выборки.',
    15,
    1
  );
  fill(sql.lastInsertRowid, [
    {
      text: 'Что обеспечивает внешний ключ (FOREIGN KEY)?',
      options: [
        ['Уникальность значения в столбце', false],
        ['Ссылочную целостность между таблицами', true],
        ['Быстрый поиск по индексу', false],
        ['Сортировку строк при выборке', false],
      ],
    },
    {
      text: 'Какие типы связи «один ко многим» есть в этой схеме?',
      type: 'multiple',
      points: 2,
      options: [
        ['Тест — вопросы', true],
        ['Вопрос — варианты ответа', true],
        ['Пользователь — один тест', false],
        ['Вариант — вопрос', false],
      ],
    },
    {
      text: 'Какой оператор выбирает строки по условию?',
      options: [['WHERE', true], ['ORDER BY', false], ['GROUP BY', false], ['JOIN', false]],
    },
    {
      text: 'Что произойдёт при ON DELETE CASCADE?',
      options: [
        ['Связанные строки удалятся вместе с родительской', true],
        ['Значение станет NULL', false],
        ['Удаление отменится', false],
        ['Строка копируется в архив', false],
      ],
    },
  ]);

  // Демо-попытка: студент прошёл тест по JavaScript на 4 балла из 6.
  const questions = db.prepare('SELECT id, points FROM questions WHERE quiz_id = ? ORDER BY position')
    .all(js.lastInsertRowid);
  const maxScore = questions.reduce((sum, q) => sum + q.points, 0);
  const attempt = db.prepare(
    'INSERT INTO attempts (quiz_id, user_id, max_score, score, started_at, finished_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(js.lastInsertRowid, demo.lastInsertRowid, maxScore, 4,
    '2026-12-11 10:05:00', '2026-12-11 10:11:00');

  const correctIds = (qid) => db
    .prepare('SELECT id FROM options WHERE question_id = ? AND is_correct = 1 ORDER BY position')
    .all(qid).map((row) => row.id);

  const addAnswer = db.prepare(
    'INSERT INTO answers (attempt_id, question_id, selected, is_correct) VALUES (?, ?, ?, ?)'
  );
  // Верно: 1, 2, 5. Частично и пусто: 3 и 4.
  const chosen = [
    correctIds(questions[0].id),
    correctIds(questions[1].id),
    correctIds(questions[2].id).slice(0, 1),
    [],
    correctIds(questions[4].id),
  ];
  questions.forEach((q, i) => {
    const ids = chosen[i];
    const right = correctIds(q.id);
    const isCorrect = ids.length === right.length && ids.every((id) => right.includes(id));
    addAnswer.run(attempt.lastInsertRowid, q.id, ids.join(','), isCorrect ? 1 : 0);
  });
}
