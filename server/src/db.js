const mysql = require('mysql2/promise');
const fs = require('node:fs');
const { env } = require('./env');

let pool = null;

function sslConfig() {
  if (!env.DB_SSL) return undefined;
  const ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
  };
  const ca = (env.DB_SSL_CA || '').trim();
  if (ca) {
    // Aceita caminho para arquivo .pem/.crt ou o próprio PEM diretamente.
    // Útil para Aiven (CA customizada). No TiDB Cloud Serverless, normalmente não é necessário.
    ssl.ca = ca.includes('-----BEGIN')
      ? ca.replace(/\\n/g, '\n')
      : fs.readFileSync(ca, 'utf8');
  }
  return ssl;
}

function configBase() {
  const config = {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
    dateStrings: true,
  };
  const ssl = sslConfig();
  if (ssl) config.ssl = ssl;
  return config;
}

async function ensureDatabase() {
  const temporario = mysql.createPool({ ...configBase(), database: undefined });
  try {
    await temporario.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4', [env.DB_NAME]);
  } catch (erro) {
    // Em bancos gerenciados (Railway) o banco jÃ¡ existe e o usuÃ¡rio pode nÃ£o ter permissÃ£o para criÃ¡-lo.
    if (!/database exists|access denied/i.test(erro.message)) {
      console.warn('[banco] NÃ£o foi possÃ­vel garantir a criaÃ§Ã£o do banco:', erro.message);
    }
  } finally {
    await temporario.end().catch(() => {});
  }
}

async function garantirColuna(tabela, coluna, definicao) {
  const [linhas] = await pool.query(
    'SELECT COUNT(*) AS total FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?',
    [env.DB_NAME, tabela, coluna],
  );
  if (Number(linhas[0].total) === 0) {
    await pool.query(`ALTER TABLE \`${tabela}\` ADD COLUMN ${definicao}`);
  }
}

async function criarTabelas() {
  await pool.query(`CREATE TABLE IF NOT EXISTS usuario (
    login VARCHAR(40) PRIMARY KEY,
    senha_hash CHAR(64) NOT NULL,
    perfil VARCHAR(20) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`CREATE TABLE IF NOT EXISTS leitor (
    id INT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL,
    telefone VARCHAR(30),
    senha_hash CHAR(64) NULL,
    removido TINYINT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`CREATE TABLE IF NOT EXISTS livro (
    isbn VARCHAR(40) PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    autor VARCHAR(120) NOT NULL,
    categoria VARCHAR(60) NOT NULL,
    tipo VARCHAR(10) NOT NULL,
    descricao TEXT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await pool.query(`CREATE TABLE IF NOT EXISTS emprestimo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    isbn VARCHAR(40) NOT NULL,
    leitor_id INT NOT NULL,
    data_emprestimo DATE NOT NULL,
    data_prevista DATE NOT NULL,
    data_devolucao DATE NULL,
    multa_paga TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY (isbn) REFERENCES livro(isbn),
    FOREIGN KEY (leitor_id) REFERENCES leitor(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Campos que o catÃ¡logo em arquivo possui e o esquema original nÃ£o tinha.
  await pool.query(`CREATE TABLE IF NOT EXISTS livro_midia (
    isbn VARCHAR(40) NOT NULL,
    serie VARCHAR(100) NULL,
    capa_url TEXT NULL,
    arquivo_url TEXT NULL,
    nome_arquivo VARCHAR(255) NULL,
    PRIMARY KEY (isbn),
    FOREIGN KEY (isbn) REFERENCES livro(isbn) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await garantirColuna('leitor', 'senha_hash', 'senha_hash CHAR(64) NULL AFTER telefone');
  await garantirColuna('leitor', 'removido', 'removido TINYINT NOT NULL DEFAULT 0');
  await garantirColuna('emprestimo', 'multa_paga', 'multa_paga TINYINT NOT NULL DEFAULT 0');
}

async function init() {
  await ensureDatabase();
  pool = mysql.createPool({ ...configBase(), database: env.DB_NAME });
  await criarTabelas();
  return pool;
}

function query(sql, params = []) {
  if (!pool) throw new Error('Banco de dados nÃ£o inicializado.');
  return pool.query(sql, params);
}

function getConnection() {
  if (!pool) throw new Error('Banco de dados nÃ£o inicializado.');
  return pool.getConnection();
}

module.exports = { init, query, getConnection, get pool() { return pool; } };

