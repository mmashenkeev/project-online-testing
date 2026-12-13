import { Router } from 'express';
import { db } from '../db.js';
import { createToken, hashPassword, verifyPassword } from '../lib/auth.js';
import { validateRegister } from '../lib/validate.js';
import { requireAuth, wrap } from '../lib/middleware.js';

const router = Router();

const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  created_at: row.created_at,
});

/* POST /api/auth/register — 201, 400 */
router.post('/register', wrap((req, res) => {
  const { errors, values } = validateRegister(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ error: 'Проверьте поля формы', fields: errors });
  }

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(values.email);
  if (exists) {
    return res.status(400).json({
      error: 'Пользователь с таким e-mail уже есть',
      fields: { email: 'E-mail уже занят' },
    });
  }

  const result = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(values.name, values.email, hashPassword(values.password));

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);

  res.status(201).json({ token: createToken({ sub: user.id }), user: publicUser(user) });
}));

/* POST /api/auth/login — 200, 400, 401 */
router.post('/login', wrap((req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Укажите e-mail и пароль' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Неверный e-mail или пароль' });
  }

  res.json({ token: createToken({ sub: user.id }), user: publicUser(user) });
}));

/* GET /api/auth/me — 200, 401 */
router.get('/me', requireAuth, wrap((req, res) => {
  res.json({ user: req.user });
}));

export default router;
