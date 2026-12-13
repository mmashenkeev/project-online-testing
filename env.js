import { loadEnvFile } from 'node:process';

// .env не обязателен: без него работают значения по умолчанию.
try {
  loadEnvFile();
} catch {
  /* файла .env нет — это нормально */
}
