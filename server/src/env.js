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
  // Para DBs gerenciados (TiDB/Aiven/Render).
  // TiDB Cloud Serverless: DB_SSL=true e DB_SSL_REJECT_UNAUTHORIZED=true (CA pública, porta 4000).
  // Aiven: DB_SSL=true + DB_SSL_CA (certificado CA). Default false mantém compatibilidade.
  DB_SSL_REJECT_UNAUTHORIZED: bool(process.env.DB_SSL_REJECT_UNAUTHORIZED, false),
  DB_SSL_CA: process.env.DB_SSL_CA || '',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-gwl-altere-em-producao',
  PORT: Number(process.env.PORT || 3000),
  // Em producao, 0.0.0.0 e exigido por Railway/Render/Fly. Localmente, o .env usa ::.
  HOST: process.env.HOST || '0.0.0.0',
  MAX_UPLOAD_MB: Number(process.env.MAX_UPLOAD_MB || 50),
  COOKIE_SECURE: bool(process.env.COOKIE_SECURE, false),
};

if (!process.env.JWT_SECRET) {
  console.warn('[seguranÃ§a] JWT_SECRET nÃ£o definido â€” usando valor apenas de desenvolvimento.');
}

module.exports = {
  env,
  ROOT,
  SERVER_ROOT,
  ASSETS: path.join(SERVER_ROOT, 'assets'),
  STORAGE: path.join(SERVER_ROOT, 'storage'),
  WEB_DIST: path.join(ROOT, 'web', 'dist'),
};



