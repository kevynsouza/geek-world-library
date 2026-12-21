-- =====================================================================
-- BIBLIOTECA V9 - banco de dados MySQL em arquivo unico
-- Cria o banco, as tabelas e os dados iniciais. Pode rodar mais de uma vez
-- (nao apaga nem duplica nada).
--
-- Em outra maquina:  mysql -u root -p < banco_biblioteca_V9.sql
--   ou no Workbench: File > Run SQL Script...
-- Depois ajuste usuario/senha em banco.properties (banco=biblioteca_v3).
--
-- Logins: admin / admin (Gerente) e biblio / biblio (Bibliotecario)
-- Leitores de exemplo (ana@, bruno@, carla@email.com): senha 1234
-- Obs.: capas e links das HQs continuam no catalogo.txt (nao ficam no banco).
-- =====================================================================
CREATE DATABASE IF NOT EXISTS biblioteca_v3 CHARACTER SET utf8mb4;
USE biblioteca_v3;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS usuario (
  login VARCHAR(40) PRIMARY KEY,
  senha_hash CHAR(64) NOT NULL,
  perfil VARCHAR(20) NOT NULL
);
CREATE TABLE IF NOT EXISTS leitor (
  id INT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL,
  telefone VARCHAR(30),
  senha_hash CHAR(64) NULL,
  removido TINYINT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS livro (
  isbn VARCHAR(40) PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  autor VARCHAR(120) NOT NULL,
  categoria VARCHAR(60) NOT NULL,
  tipo VARCHAR(10) NOT NULL,
  descricao TEXT
);
CREATE TABLE IF NOT EXISTS emprestimo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  isbn VARCHAR(40) NOT NULL,
  leitor_id INT NOT NULL,
  data_emprestimo DATE NOT NULL,
  data_prevista DATE NOT NULL,
  data_devolucao DATE NULL,
  multa_paga TINYINT NOT NULL DEFAULT 0,
  FOREIGN KEY (isbn) REFERENCES livro(isbn),
  FOREIGN KEY (leitor_id) REFERENCES leitor(id)
);

-- Usuarios do sistema (senha em SHA-256)
INSERT IGNORE INTO usuario (login, senha_hash, perfil) VALUES
  ('admin', '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', 'Gerente'),
  ('biblio', '1ae85ad204dcc4529eefabe2a7ed40b1df817c0a86b890d6ba991cd51e2cfa1f', 'Bibliotecário');

-- Leitores de exemplo (senha 1234)
INSERT IGNORE INTO leitor (id, nome, email, telefone, senha_hash, removido) VALUES
  (1, 'Ana Souza', 'ana@email.com', '', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 0),
  (2, 'Bruno Lima', 'bruno@email.com', '', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 0),
  (3, 'Carla Dias', 'carla@email.com', '', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 0);

-- Acervo (mesmo conteudo do catalogo.txt)
INSERT IGNORE INTO livro (isbn, titulo, autor, categoria, tipo, descricao) VALUES
  ('HQ-GS-0', 'Guerras Secretas #0', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Edição especial (Free Comic Book Day) que apresenta a saga Guerras Secretas.'),
  ('HQ-GS-1', 'Guerras Secretas #1', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #1. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-2', 'Guerras Secretas #2', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #2. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-3', 'Guerras Secretas #3', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #3. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-4', 'Guerras Secretas #4', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #4. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-5', 'Guerras Secretas #5', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #5. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-6', 'Guerras Secretas #6', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #6. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-7', 'Guerras Secretas #7', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #7. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-8', 'Guerras Secretas #8', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #8. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('HQ-GS-9', 'Guerras Secretas #9', 'Jonathan Hickman', 'Super-heróis', 'HQ', 'Guerras Secretas (2015), edição #9. Roteiro de Jonathan Hickman, arte de Esad Ribic.'),
  ('978-85-359-0277-5', 'Dom Casmurro', 'Machado de Assis', 'Romance', 'Livro', 'Clássico da literatura brasileira.'),
  ('978-85-359-0278-2', 'O Hobbit', 'J.R.R. Tolkien', 'Fantasia', 'Livro', 'A jornada de Bilbo Bolseiro.'),
  ('LV-HP-1', 'Harry Potter e a Pedra Filosofal', 'J.K. Rowling', 'Fantasia', 'Livro', 'Harry descobre que é bruxo e começa os estudos em Hogwarts.'),
  ('LV-DB-1', 'Diário de um Banana', 'Jeff Kinney', 'Infantojuvenil', 'Livro', 'O diário bem-humorado de Greg Heffley no começo do ensino médio.');

-- Emprestimos de demonstracao (so entram se a tabela estiver vazia):
-- Dom Casmurro em dia, Diario de um Banana ATRASADO (gera multa), O Hobbit ja devolvido.
INSERT INTO emprestimo (isbn, leitor_id, data_emprestimo, data_prevista, data_devolucao)
SELECT * FROM (
  SELECT '978-85-359-0277-5' AS isbn, 1 AS leitor_id, CURDATE() - INTERVAL 3 DAY AS de, CURDATE() - INTERVAL 3 DAY + INTERVAL 7 DAY AS dp, NULL AS dd
  UNION ALL SELECT 'LV-DB-1', 2, CURDATE() - INTERVAL 12 DAY, CURDATE() - INTERVAL 12 DAY + INTERVAL 7 DAY, NULL
  UNION ALL SELECT '978-85-359-0278-2', 3, CURDATE() - INTERVAL 10 DAY, CURDATE() - INTERVAL 10 DAY + INTERVAL 7 DAY, CURDATE() - INTERVAL 4 DAY
) d
WHERE NOT EXISTS (SELECT 1 FROM emprestimo);
