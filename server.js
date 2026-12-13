import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/auth.js';
import quizRoutes from './routes/quizzes.js';
import attemptRoutes from './routes/attempts.js';
import userRoutes from './routes/users.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3200;

app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

/* ---------- API ---------- */
app.use('/api/auth', authRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/users', userRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Метод API не найден' });
});

/* ---------- Страницы ---------- */
const page = (file) => (req, res) => res.sendFile(path.join(__dirname, 'public', file));

app.get('/', page('index.html'));
app.get('/login', page('login.html'));
app.get('/quiz', page('quiz.html'));
app.get('/result', page('result.html'));
app.get('/edit', page('edit.html'));
app.get('/admin', page('admin.html'));

/* ---------- Обработка ошибок ---------- */
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
  }
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`Quiz app: http://127.0.0.1:${PORT}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Порт ${PORT} уже занят. Укажите другой порт: PORT=${PORT + 1} npm start`);
    process.exit(1);
  }
  throw error;
});
