const path = require('node:path');
const fs = require('node:fs');
const dotenv = require('dotenv');

const ROOT = path.resolve(__dirname, '../..');
const SERVER_ROOT = path.resolve(__dirname, '..');

for (const arquivo of [path.join(ROOT, '.env'), path.join(SERVER_ROOT, '.env')]) {
  if (fs.existsSync(arquivo)) dotenv.config({ path: arquivo });
}

function bool(valor, padrao = false) {
  if (valor === undefined || valor === null || valor === '') return padrao;
  return ['1', 'true', 'yes', 'on'].includes(String(valor).toLowerCase());
}

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  DB_NAME: process.env.DB_NAME || 'biblioteca_v3',
  DB_SSL: bool(process.env.DB_SSL, false),
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-gwl-altere-em-producao',
  PORT: Number(process.env.PORT || 3000),
  // Em produção, 0.0.0.0 é exigido por Railway/Render/Fly. Localmente, o .env usa ::.
  HOST: process.env.HOST || '0.0.0.0',
  MAX_UPLOAD_MB: Number(process.env.MAX_UPLOAD_MB || 50),
  COOKIE_SECURE: bool(process.env.COOKIE_SECURE, false),
};

if (!process.env.JWT_SECRET) {
  console.warn('[segurança] JWT_SECRET não definido — usando valor apenas de desenvolvimento.');
}

module.exports = {
  env,
  ROOT,
  SERVER_ROOT,
  ASSETS: path.join(SERVER_ROOT, 'assets'),
  STORAGE: path.join(SERVER_ROOT, 'storage'),
  WEB_DIST: path.join(ROOT, 'web', 'dist'),
};
