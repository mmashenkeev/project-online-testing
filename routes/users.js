import { Router } from 'express';
import { db } from '../db.js';
import { requireAdmin, requireAuth, wrap } from '../lib/middleware.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const SELECT_USER = `
  SELECT u.id, u.name, u.email, u.role, u.created_at,
         (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id AND a.finished_at IS NOT NULL) AS attempts_count
  FROM users u
`;

/* GET /api/users — 200, 403 */
router.get('/', wrap((req, res) => {
  res.json({ items: db.prepare(`${SELECT_USER} ORDER BY u.id`).all() });
}));

/* PATCH /api/users/:id/role — 200, 400, 404 */
router.patch('/:id/role', wrap((req, res) => {
  const role = req.body?.role;
  if (!['student', 'admin'].includes(role)) {
    return res.status(400).json({
      error: 'Недопустимая роль',
      fields: { role: 'Роль: student или admin' },
    });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  if (user.id === req.user.id) {
    return res.status(400).json({ error: 'Нельзя менять свою роль' });
  }

  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, user.id);
  res.json({ item: db.prepare(`${SELECT_USER} WHERE u.id = ?`).get(user.id) });
}));

/* DELETE /api/users/:id — 200, 400, 404 */
router.delete('/:id', wrap((req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id));
  if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
  if (user.id === req.user.id) {
    return res.status(400).json({ error: 'Нельзя удалить свой аккаунт' });
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  res.json({ ok: true });
}));

export default router;
