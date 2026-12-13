import { Router } from 'express';
import { db } from '../db.js';
import { validateAnswers } from '../lib/validate.js';
import { requireAuth, wrap } from '../lib/middleware.js';

const router = Router();
router.use(requireAuth);

const SELECT_ATTEMPT = `
  SELECT a.id, a.quiz_id, a.user_id, a.max_score, a.score, a.started_at, a.finished_at,
         q.title AS quiz_title, u.name AS user_name, u.email AS user_email
  FROM attempts a
  JOIN quizzes q ON q.id = a.quiz_id
  JOIN users u   ON u.id = a.user_id
`;

/* GET /api/attempts?scope=all — 200, 403 */
router.get('/', wrap((req, res) => {
  const all = req.user.role === 'admin' && req.query.scope === 'all';
  const sql = `${SELECT_ATTEMPT}
    ${all ? '' : 'WHERE a.user_id = ?'}
    ORDER BY COALESCE(a.finished_at, a.started_at) DESC, a.id DESC`;
  const items = db.prepare(sql).all(...(all ? [] : [req.user.id]));
  res.json({ items });
}));

/* GET /api/attempts/:id — 200, 400, 404 */
router.get('/:id', wrap((req, res) => {
  const attempt = db.prepare(`${SELECT_ATTEMPT} WHERE a.id = ?`).get(Number(req.params.id));
  if (!attempt) return res.status(404).json({ error: 'Попытка не найдена' });
  if (attempt.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(404).json({ error: 'Попытка не найдена' });
  }
  if (!attempt.finished_at) {
    return res.status(400).json({ error: 'Тест ещё не завершён' });
  }

  const questions = db.prepare(`
    SELECT q.id, q.text, q.type, q.points, q.position FROM questions q
    WHERE q.quiz_id = ? ORDER BY q.position, q.id
  `).all(attempt.quiz_id);

  const answers = db.prepare('SELECT * FROM answers WHERE attempt_id = ?').all(attempt.id);
  const byQuestion = new Map(answers.map((answer) => [answer.question_id, answer]));

  for (const question of questions) {
    const answer = byQuestion.get(question.id);
    const chosen = answer ? String(answer.selected).split(',').filter(Boolean).map(Number) : [];
    question.options = db.prepare(
      'SELECT id, text, is_correct FROM options WHERE question_id = ? ORDER BY position, id'
    ).all(question.id);
    question.chosen = chosen;
    question.is_correct = Boolean(answer?.is_correct);
    question.earned = question.is_correct ? question.points : 0;
    question.correct_ids = question.options.filter((o) => o.is_correct).map((o) => o.id);
    question.options.forEach((option) => {
      option.chosen = chosen.includes(option.id);
      delete option.is_correct;
    });
  }

  const percent = attempt.max_score
    ? Math.round((attempt.score / attempt.max_score) * 100)
    : 0;

  res.json({ item: { ...attempt, percent, questions } });
}));

/* POST /api/attempts — 201, 400, 404 */
router.post('/', wrap((req, res) => {
  const quizId = Number(req.body?.quiz_id);
  const quiz = db.prepare('SELECT * FROM quizzes WHERE id = ?').get(quizId);
  if (!quiz || (!quiz.published && req.user.role !== 'admin')) {
    return res.status(404).json({ error: 'Тест не найден' });
  }

  const maxScore = db
    .prepare('SELECT COALESCE(SUM(points), 0) AS n FROM questions WHERE quiz_id = ?')
    .get(quizId).n;
  if (maxScore === 0) {
    return res.status(400).json({ error: 'В тесте нет вопросов' });
  }

  const result = db
    .prepare('INSERT INTO attempts (quiz_id, user_id, max_score) VALUES (?, ?, ?)')
    .run(quizId, req.user.id, maxScore);

  const attempt = db.prepare(`${SELECT_ATTEMPT} WHERE a.id = ?`).get(result.lastInsertRowid);
  res.status(201).json({ item: attempt });
}));

/* POST /api/attempts/:id/submit — 200, 400, 404 */
router.post('/:id/submit', wrap((req, res) => {
  const attempt = db.prepare('SELECT * FROM attempts WHERE id = ?').get(Number(req.params.id));
  if (!attempt) return res.status(404).json({ error: 'Попытка не найдена' });
  if (attempt.user_id !== req.user.id) {
    return res.status(404).json({ error: 'Попытка не найдена' });
  }
  if (attempt.finished_at) {
    return res.status(400).json({ error: 'Тест уже завершён' });
  }

  const { errors, values } = validateAnswers(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ error: 'Проверьте ответы', fields: errors });
  }

  const questions = db
    .prepare('SELECT id, points, type FROM questions WHERE quiz_id = ?')
    .all(attempt.quiz_id);
  const answerByQuestion = new Map(values.answers.map((a) => [a.question_id, a.option_ids]));

  const addAnswer = db.prepare(
    'INSERT OR REPLACE INTO answers (attempt_id, question_id, selected, is_correct) VALUES (?, ?, ?, ?)'
  );

  let score = 0;
  let correctCount = 0;

  db.exec('BEGIN');
  try {
    for (const question of questions) {
      const allowed = db.prepare('SELECT id FROM options WHERE question_id = ?')
        .all(question.id).map((row) => row.id);
      const chosen = (answerByQuestion.get(question.id) ?? []).filter((id) => allowed.includes(id));

      const correctIds = db
        .prepare('SELECT id FROM options WHERE question_id = ? AND is_correct = 1')
        .all(question.id).map((row) => row.id);

      const isCorrect = chosen.length === correctIds.length
        && chosen.every((id) => correctIds.includes(id));

      if (isCorrect) {
        score += question.points;
        correctCount += 1;
      }
      addAnswer.run(attempt.id, question.id, chosen.join(','), isCorrect ? 1 : 0);
    }

    db.prepare("UPDATE attempts SET score = ?, finished_at = datetime('now') WHERE id = ?")
      .run(score, attempt.id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const saved = db.prepare(`${SELECT_ATTEMPT} WHERE a.id = ?`).get(attempt.id);
  res.json({
    item: {
      ...saved,
      correct_count: correctCount,
      total_questions: questions.length,
      percent: saved.max_score ? Math.round((score / saved.max_score) * 100) : 0,
    },
  });
}));

export default router;
