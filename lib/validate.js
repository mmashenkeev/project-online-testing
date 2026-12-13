export const QUIZ_TYPES = ['single', 'multiple'];

export function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Регистрация. Возвращает ошибки по полям. */
export function validateRegister(body = {}) {
  const errors = {};
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');

  if (name.length < 2) errors.name = 'Имя должно быть не короче 2 символов';
  else if (name.length > 60) errors.name = 'Имя должно быть не длиннее 60 символов';
  if (!isEmail(email)) errors.email = 'Укажите корректный e-mail';
  if (password.length < 6) errors.password = 'Пароль должен быть не короче 6 символов';
  else if (password.length > 100) errors.password = 'Пароль слишком длинный';

  return { errors, values: { name, email, password } };
}

/** Тест вместе с вопросами. */
export function validateQuiz(body = {}) {
  const errors = {};
  const title = String(body.title ?? '').trim();
  const description = String(body.description ?? '').trim();
  const timeLimit = Number(body.time_limit ?? 0);
  const published = body.published === false || body.published === 0 ? 0 : 1;

  if (title.length < 3) errors.title = 'Название должно быть не короче 3 символов';
  else if (title.length > 120) errors.title = 'Название должно быть не длиннее 120 символов';
  if (description.length > 600) errors.description = 'Описание должно быть не длиннее 600 символов';
  if (!Number.isInteger(timeLimit) || timeLimit < 0 || timeLimit > 180) {
    errors.time_limit = 'Время указывается целым числом минут от 0 до 180';
  }

  const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
  if (rawQuestions.length < 1) errors.questions = 'Добавьте хотя бы один вопрос';
  if (rawQuestions.length > 30) errors.questions = 'Не больше 30 вопросов';

  const questions = [];
  rawQuestions.forEach((raw, index) => {
    const number = index + 1;
    const text = String(raw?.text ?? '').trim();
    const type = QUIZ_TYPES.includes(raw?.type) ? raw.type : 'single';
    const points = Number(raw?.points ?? 1);
    const rawOptions = Array.isArray(raw?.options) ? raw.options : [];

    if (text.length < 5) errors[`question_${index}`] = `Вопрос ${number}: текст короче 5 символов`;
    else if (text.length > 300) errors[`question_${index}`] = `Вопрос ${number}: текст длиннее 300 символов`;
    if (!Number.isInteger(points) || points < 1 || points > 10) {
      errors[`question_${index}`] = `Вопрос ${number}: баллы от 1 до 10`;
    }
    if (rawOptions.length < 2) errors[`question_${index}`] = `Вопрос ${number}: нужно минимум 2 варианта`;
    if (rawOptions.length > 6) errors[`question_${index}`] = `Вопрос ${number}: не больше 6 вариантов`;

    const options = rawOptions.map((option) => ({
      text: String(option?.text ?? '').trim(),
      is_correct: option?.is_correct === true || option?.is_correct === 1 ? 1 : 0,
    }));

    if (options.some((option) => option.text.length < 1)) {
      errors[`question_${index}`] = `Вопрос ${number}: заполните все варианты`;
    }
    const correct = options.filter((option) => option.is_correct).length;
    if (correct === 0) errors[`question_${index}`] = `Вопрос ${number}: отметьте верный вариант`;
    if (type === 'single' && correct > 1) {
      errors[`question_${index}`] = `Вопрос ${number}: для одного ответа верный вариант один`;
    }

    questions.push({ text, type, points, options });
  });

  return {
    errors,
    values: { title, description, time_limit: timeLimit, published, questions },
  };
}

/** Ответы на тест: массив { question_id, option_ids }. */
export function validateAnswers(body = {}) {
  const errors = {};
  const raw = Array.isArray(body.answers) ? body.answers : [];
  if (raw.length === 0) errors.answers = 'Нет ответов';

  const answers = raw.map((item) => ({
    question_id: Number(item?.question_id),
    option_ids: (Array.isArray(item?.option_ids) ? item.option_ids : [])
      .map(Number)
      .filter((id) => Number.isInteger(id) && id > 0),
  }));

  if (answers.some((item) => !Number.isInteger(item.question_id) || item.question_id < 1)) {
    errors.answers = 'Некорректный номер вопроса';
  }

  return { errors, values: { answers } };
}
