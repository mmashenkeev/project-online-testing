import { Router } from 'express';
import { db } from '../db.js';
import { validateQuiz } from '../lib/validate.js';
import { requireAdmin, requireAuth, wrap } from '../lib/middleware.js';

const router = Router();

const SELECT_QUIZ = `
  SELECT q.id, q.title, q.description, q.time_limit, q.published, q.created_at,
         u.name AS author_name,
         (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id)   AS questions_count,
         (SELECT COALESCE(SUM(points), 0) FROM questions qq WHERE qq.quiz_id = q.id) AS max_score
  FROM quizzes q
  JOIN users u ON u.id = q.author_id
`;

function quizDetail(id, { withCorrect }) {
  const quiz = db.prepare(`${SELECT_QUIZ} WHERE q.id = ?`).get(id);
  if (!quiz) return null;

  const questions = db.prepare(
    'SELECT id, text, type, points, position FROM questions WHERE quiz_id = ? ORDER BY position, id'
  ).all(id);

  for (const question of questions) {
    const fields = withCorrect ? 'id, text, is_correct, position' : 'id, text, position';
    question.options = db
      .prepare(`SELECT ${fields} FROM options WHERE question_id = ? ORDER BY position, id`)
      .all(question.id);
    if (!withCorrect) question.options.forEach((option) => delete option.is_correct);
  }

  return { ...quiz, questions };
}

function replaceQuestions(quizId, questions) {
  db.prepare('DELETE FROM questions WHERE quiz_id = ?').run(quizId);
  const addQuestion = db.prepare(`
    INSERT INTO questions (quiz_id, text, type, points, position) VALUES (?, ?, ?, ?, ?)
  `);
  const addOption = db.prepare(
    'INSERT INTO options (question_id, text, is_correct, position) VALUES (?, ?, ?, ?)'
  );
  questions.forEach((question, index) => {
    const row = addQuestion.run(quizId, question.text, question.type, question.points, index);
    question.options.forEach((option, optionIndex) => {
      addOption.run(row.lastInsertRowid, option.text, option.is_correct, optionIndex);
    });
  });
}

/* GET /api/quizzes?q= — 200, 401 */
router.get('/', requireAuth, wrap((req, res) => {
  const where = [];
  const params = [];

  if (req.user.role !== 'admin') {
    where.push('q.published = 1');
  }

  const q = String(req.query.q ?? '').trim();
  if (q) {
    where.push('(q.title LIKE ? OR q.description LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }

  const sql = `${SELECT_QUIZ}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY q.published DESC, q.id DESC`;

  const items = db.prepare(sql).all(...params);
  const best = db.prepare(`
    SELECT quiz_id, MAX(score) AS best, COUNT(*) AS tries
    FROM attempts WHERE user_id = ? AND finished_at IS NOT NULL
    GROUP BY quiz_id
  `).all(req.user.id);
  const byQuiz = new Map(best.map((row) => [row.quiz_id, row]));
  items.forEach((item) => {
    item.my_best = byQuiz.get(item.id)?.best ?? null;
    item.my_tries = byQuiz.get(item.id)?.tries ?? 0;
  });

  res.json({ items });
}));

/* GET /api/quizzes/:id — 200, 401, 404 */
router.get('/:id', requireAuth, wrap((req, res) => {
  const withCorrect = req.user.role === 'admin';
  const quiz = quizDetail(Number(req.params.id), { withCorrect });
  if (!quiz || (!quiz.published && !withCorrect)) {
    return res.status(404).json({ error: 'Тест не найден' });
  }
  res.json({ item: quiz });
}));

/* POST /api/quizzes — 201, 400, 403 */
router.post('/', requireAuth, requireAdmin, wrap((req, res) => {
  const { errors, values } = validateQuiz(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ error: 'Проверьте поля формы', fields: errors });
  }

  let quizId;
  db.exec('BEGIN');
  try {
    const result = db.prepare(`
      INSERT INTO quizzes (author_id, title, description, time_limit, published)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.user.id, values.title, values.description, values.time_limit, values.published);
    quizId = Number(result.lastInsertRowid);
    replaceQuestions(quizId, values.questions);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  res.status(201).json({ item: quizDetail(quizId, { withCorrect: true }) });
}));

/* PUT /api/quizzes/:id — 200, 400, 404 */
router.put('/:id', requireAuth, requireAdmin, wrap((req, res) => {
  const id = Number(req.params.id);
  const exists = db.prepare('SELECT id FROM quizzes WHERE id = ?').get(id);
  if (!exists) return res.status(404).json({ error: 'Тест не найден' });

  const { errors, values } = validateQuiz(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ error: 'Проверьте поля формы', fields: errors });
  }

  db.exec('BEGIN');
  try {
    db.prepare(`
      UPDATE quizzes SET title = ?, description = ?, time_limit = ?, published = ? WHERE id = ?
    `).run(values.title, values.description, values.time_limit, values.published, id);
    replaceQuestions(id, values.questions);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  res.json({ item: quizDetail(id, { withCorrect: true }) });
}));

/* DELETE /api/quizzes/:id — 200, 404 */
router.delete('/:id', requireAuth, requireAdmin, wrap((req, res) => {
  const id = Number(req.params.id);
  const exists = db.prepare('SELECT id FROM quizzes WHERE id = ?').get(id);
  if (!exists) return res.status(404).json({ error: 'Тест не найден' });

  db.prepare('DELETE FROM quizzes WHERE id = ?').run(id);
  res.json({ ok: true });
}));

export default router;
