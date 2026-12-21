# Geek World Library — Versão Web

Versão web completa e fiel do sistema desktop **Geek World Library** (Java Swing + MySQL). Mantém o HUD preto/laranja, o catálogo visual em grade, a área do leitor, o painel administrativo e o leitor de HQs `.cbz`/`.cbr`, agora com uma API REST em Node.js e frontend React.
## Aviso legal e direitos autorais

Este repositório e a aplicação **Geek World Library** foram desenvolvidos exclusivamente para **fins acadêmicos, educacionais e de portfólio**.

- O projeto **não hospeda, distribui nem incentiva a pirataria** ou o compartilhamento não autorizado de livros, HQs ou qualquer obra protegida por direitos autorais.
- Títulos, autores, capas e sinopses exibidos nas capturas de tela e nos dados iniciais de demonstração têm caráter meramente ilustrativo para testar as funcionalidades do sistema (catálogo, busca, empréstimos e controle de prazos).
- O leitor integrado de arquivos `.cbz`/`.cbr` destina-se apenas ao uso com **arquivos próprios, autorizados ou de domínio público**.
- Caso você seja titular de algum direito autoral e identifique qualquer conteúdo indevido neste repositório, entre em contato para que a remoção seja feita imediatamente.

## Capturas de tela

### Catálogo e séries de HQs
![Catálogo principal](docs/screenshots/catalogo.png)
![Série Guerras Secretas](docs/screenshots/serie-hq.png)

### Painel Administrativo
![Acervo — cadastro e edição](docs/screenshots/admin-acervo.png)
![Devoluções e multas](docs/screenshots/admin-devolucoes.png)
![Relatórios](docs/screenshots/admin-relatorios.png)

## Sobre o projeto

A **Geek World Library** nasceu como um projeto acadêmico (A3) focado na informatização e modernização da gestão de bibliotecas, alinhado ao **ODS 4 (Educação de Qualidade)** da ONU.

O desenvolvimento seguiu etapas completas de engenharia de software — definição do modelo de processo, levantamento de requisitos funcionais e não funcionais (RF e RNF), estudo de viabilidade, prototipação de interfaces, diagramas UML (casos de uso e classes) e estrutura analítica do projeto (WBS).

Após a versão desktop original em **Java Swing + MySQL**, o sistema foi migrado para a web com **Node.js, Express e React**, mantendo a compatibilidade com o banco de dados original e adicionando recursos como agrupamento de HQs por série e leitor integrado de arquivos `.cbz`/`.cbr`.

### Integrantes do projeto original
- Gabriel Paes
- Isaque Augusto Oliveira
- Kevyn Rodrigues Nunes de Souza
- Pedro Henrique Silva Silveira

## Arquitetura

```text
┌──────────────────────────────┐
│ React + Vite + Tailwind (web)│  → build estático em web/dist
└───────────────┬──────────────┘
                │ /api + /assets + /storage
┌───────────────▼──────────────┐
│ Express + mysql2 (server)    │  → um único processo/serviço
│ JWT em cookie httpOnly       │
│ cache de capas/HQs em disco  │
└───────────────┬──────────────┘
                │
┌───────────────▼──────────────┐
│ MySQL (Railway ou local)     │  → usuario, leitor, livro, emprestimo
│                              │     + livro_midia (mídia/série)
└──────────────────────────────┘
```

## Requisitos

- Node.js 20+ (testado com 22)
- MySQL 8+ (local ou Railway)
- npm 10+

## Instalação

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
# edite o .env com os dados do seu MySQL
npm run build             # gera web/dist
npm start                 # API + frontend na porta 3000
```

Acesse `http://localhost:3000`.

## Variáveis de ambiente

| Variável | Exemplo | Descrição |
|---|---|---|
| `DB_HOST` | `shortline.proxy.rlwy.net` | Host do MySQL |
| `DB_PORT` | `36964` | Porta |
| `DB_USER` | `root` | Usuário |
| `DB_PASSWORD` | `...` | Senha (nunca versionar) |
| `DB_NAME` | `railway` | Nome do banco |
| `DB_SSL` | `true` | `true` para Railway |
| `JWT_SECRET` | chave longa e aleatória | Assinatura dos cookies |
| `COOKIE_SECURE` | `false` | `true` quando servir por HTTPS |
| `HOST` | `0.0.0.0` | Endereço de escuta; use `::` no desenvolvimento local |
| `PORT` | `3000` | Porta HTTP (a plataforma pode substituir) |
| `MAX_UPLOAD_MB` | `50` | Limite de upload de capa/HQ |

## Logins iniciais (demonstração)

| Área | Usuário | Senha |
|---|---|---|
| Gerente | `admin` | `admin` |
| Bibliotecário | `biblio` | `biblio` |
| Leitores de exemplo | `ana@email.com`, `bruno@email.com`, `carla@email.com` | `1234` |

> **Atenção:** As credenciais acima existem apenas para fins de demonstração e teste local. Em produção pública, altere as senhas padrão.

Na primeira inicialização o sistema cria as tabelas (se faltarem), semeia usuários/leitores e importa `server/assets/catalogo.txt` para o banco quando a tabela `livro` está vazia. O seed é independente: pode rodar quantas vezes quiser (`npm run seed`).

> **Segurança:** o ZIP original continha um `banco.properties` com credenciais reais. Rotacione essa senha no Railway antes de publicar. O `.env` está no `.gitignore`.

## MySQL local (opcional)

```bash
docker compose up -d
# use no .env:
# DB_HOST=localhost, DB_PORT=3306, DB_USER=gwl,
# DB_PASSWORD=gwl, DB_NAME=biblioteca_v3, DB_SSL=false
```

O seed também detecta e corrige automaticamente acentos corrompidos em acervos importados do app Java (por exemplo `Super-herÃ³is` ou `Super-herói`), sem sobrescrever títulos editados no painel administrativo.

## Regras de negócio preservadas

- Prazo de devolução: **7 dias**.
- Multa: **R$ 1,50 por dia de atraso**, calculada até a devolução (ou até hoje, se ainda ativo).
- Empréstimo bloqueado se o exemplar já estiver emprestado ou se o leitor tiver multa pendente/atraso.
- Remoção de leitor é lógica (`removido = 1`) e bloqueada enquanto houver empréstimo ativo.
- Remoção de exemplar emprestado (ou com histórico) é bloqueada para preservar o histórico.
- Senhas em **SHA-256**, compatíveis com os hashes do sistema Java.
- Gerente pode entrar também como Bibliotecário; ao trocar para perfil administrativo, a sessão do leitor é encerrada.
- Leitura de HQ só é liberada para quem possui empréstimo ativo daquele item.

## Estrutura de arquivos

- `server/src/app.js` — servidor Express, estáticos e fallback SPA.
- `server/src/db.js` — pool MySQL, criação/atualização do esquema.
- `server/src/seed.js` — carga inicial a partir de `catalogo.txt`.
- `server/src/rules.js` — prazo, multa, validações e mensagens pt-BR.
- `server/src/services/emprestimos.js` — transações de empréstimo/devolução/multa.
- `server/src/services/download.js` — download com cache e validação de assinatura (ZIP/RAR/JPG/PNG).
- `server/src/services/paginas.js` — extração e ordenação natural das páginas de `.cbz`/`.cbr`.
- `server/src/routes/**` — API REST (catálogo, auth, leitor, admin, HQ, capas).
- `web/src/**` — interface React (Sidebar, Banner, CapaCard, detalhes, áreas do leitor/admin, leitor de HQ).

## Principais rotas

- **Público/leitor:** `GET /api/catalogo`, `GET /api/catalogo/:isbn`, `GET /api/capas/:isbn`, `POST /api/auth/leitor/login`, `POST /api/auth/leitor/registrar`, `POST /api/auth/logout`, `GET /api/sessao`, `GET/PATCH /api/leitor/perfil`, `POST /api/leitor/senha`, `GET /api/leitor/emprestimos`, `POST /api/emprestimos`, `GET /api/hq/:isbn/paginas`, `GET /api/hq/:isbn/pagina/:n`.
- **Admin:** `POST /api/auth/admin/login`, `GET/POST/PUT/DELETE /api/admin/livros`, `GET/POST/PUT/DELETE /api/admin/leitores`, `GET/POST /api/admin/emprestimos`, `POST /api/admin/emprestimos/:id/devolucao`, `GET /api/admin/multas`, `POST /api/admin/multas/:id/pagar`, `GET /api/admin/relatorio`, `POST /api/admin/midia`.

## Leitura de HQs

O servidor baixa o arquivo do link cadastrado (Dropbox `dl=1`), guarda em `server/storage/cache/` e extrai as páginas. `.cbz` é tratado como ZIP; `.cbr`/`.rar` é lido com `node-unrar-js` (WASM, sem precisar instalar o UnRAR). A ordenação é natural (`2.jpg` antes de `10.jpg`). Se o arquivo for um pacote com vários volumes, o servidor extrai apenas o volume `#N` indicado no título.

## Desenvolvimento

```bash
npm run dev        # API (node --watch) + Vite em paralelo
```

O Vite usa proxy para `/api` no servidor 3000 (configurado em `web/vite.config.js`).

## Testes

Com o servidor rodando:

```bash
node server/test/smoke.js
```

O smoke test cobre health, catálogo, filtros, login admin/leitor, primeiro acesso, CRUD de leitor e livro, empréstimo, bloqueio de exemplar emprestado, devolução, multas e a regra de leitura. Os registros temporários são removidos ao final.

## Publicação contínua (um único serviço)

A aplicação é um único processo: o Express serve `web/dist` e a API `/api` na mesma porta. Não há CORS nem dois deploys.

### Railway (recomendado, porque o MySQL já está lá)

1. Inicialize/envie o código em um repositório GitHub/GitLab e conecte-o ao Railway.
2. Crie um **Web Service** a partir da raiz do repositório.
3. Build: `npm ci && npm run build`. Start: `npm start`.
4. Defina no painel as variáveis do `.env.example`, com:
   - `DB_*` do MySQL existente, `DB_SSL=true`;
   - `JWT_SECRET` longo e aleatório;
   - `COOKIE_SECURE=true` (há HTTPS no domínio público);
   - `NODE_ENV=production`, `HOST=0.0.0.0`;
   - `PORT` deixado em branco — a plataforma injeta o valor.
5. Healthcheck: `/api/health`. Ative reinício automático (`ON_FAILURE`/`ALWAYS`) e domínio público.
6. O seed roda sozinho na inicialização; para forçar: `npm run seed`.
7. **Rotacione a senha do MySQL** antes de publicar e nunca envie `.env` para o repositório.

### Docker (qualquer host)

```bash
docker build -t geek-world-library .
docker run --env-file .env -p 3000:3000 geek-world-library
```

Também serve em Render, Fly.io, VPS etc. Use um **plano always-on/pago**: planos gratuitos dormem após inatividade, então o site não fica “sempre” no ar.

> O disco de deploys efêmeros não persiste. Capas e logo estão versionadas em `server/assets/`, mas o cache de HQs e os uploads em `server/storage/` são recriados/baixados. Para produção robusta, troque `server/storage/` por um volume ou armazenamento de objetos.

## Compatibilidade com o projeto Java

As quatro tabelas originais (`usuario`, `leitor`, `livro`, `emprestimo`) foram mantidas. A quinta tabela `livro_midia` guarda apenas os campos que existiam no `catalogo.txt`/modelo Java (`serie`, `capa`, `arquivo`) e que não havia no banco original. Os hashes SHA-256 e a remoção lógica continuam idênticos, então o mesmo banco pode ser usado pelo app desktop e pela versão web.

## Nota sobre o desenvolvimento

A versão web foi construída com auxílio de ferramentas de IA (OpenCode) para acelerar a migração do sistema desktop original (Java Swing + MySQL) para Node.js e React. A definição de requisitos, regras de negócio, modelagem do banco de dados, prototipação visual, revisão de segurança e deploy foram conduzidos pelo autor/equipe.
