# Geek World Library — Sobre o projeto

## Visão geral

O **Geek World Library** é uma versão web completa do sistema de biblioteca Geek World Library. O projeto reúne catálogo de livros e HQs, autenticação de leitor/admin, empréstimos, multas, painel administrativo e leitor de HQ no navegador.

- **Site publicado (Railway):** https://gwl-web-production.up.railway.app
- **Repositório:** este projeto (código-fonte do site)

## Capturas de tela

### Catálogo e séries de HQs
![Catálogo principal](screenshots/catalogo.png)
![Série Guerras Secretas](screenshots/serie-hq.png)

### Painel Administrativo
![Acervo — cadastro e edição](screenshots/admin-acervo.png)
![Devoluções e multas](screenshots/admin-devolucoes.png)
![Relatórios](screenshots/admin-relatorios.png)

## Funcionalidades

- **Catálogo** com busca, filtro por categoria/tipo (HQ/Livro), cards de capa e pastas de série.
- **Detalhes da obra** com status (disponível/emprestado), descrição e ações.
- **Leitor**: cadastro, login, primeiro acesso, perfil, troca de senha, empréstimos ativos/histórico.
- **Empréstimo/devolução** com regras de negócio.
- **Multa**: R$ 1,50 por dia de atraso (atraso nunca negativo), bloqueio por multa pendente.
- **Painel admin** (Gerente/Bibliotecário): visão geral, leitores, acervo, empréstimos/devoluções e multas.
- **Leitor de HQ** no navegador (tela cheia, zoom), disponível apenas para leitor logado com empréstimo ativo da obra.
- **Tema visual** fiel ao projeto original (paleta do `Tema.java`, logo e identidade Geek World).

## Regras de negócio

- Prazo de empréstimo: **7 dias**.
- Multa: **R$ 1,50/dia** de atraso.
- Atraso nunca é negativo.
- Bloqueio de empréstimo quando há exemplar já emprestado ou multa pendente.
- E-mail de leitor único.
- Senha mínima de 4 caracteres.
- Senhas armazenadas com **SHA-256** (compatível com o sistema Java original).
- Remoção lógica de leitor (`removido`).
- Campos de compatibilidade preservados (`multa_paga`, estrutura das tabelas originais).

## Stack técnica

| Camada | Tecnologia |
|---|---|
| Frontend | React + Vite + Tailwind CSS |
| Backend | Node.js + Express |
| Banco | MySQL (`mysql2`) |
| Auth | JWT em cookie `httpOnly` |
| Deploy | Serviço único (Express serve `web/dist` + API `/api`) |

## Como as capas e HQs funcionam

O catálogo vem de `server/assets/catalogo.txt` (seed para o banco).

- **Capa local** (`/assets/capas/...`): servida diretamente pelo Express. Usada nas capas locais adicionadas ao projeto.
- **Capa por link (Dropbox)**: o backend baixa a imagem, valida assinatura binária e guarda cache em `server/storage/cache/capas/`.
- **Arquivo de HQ (`.cbz/.cbr`) por link (Dropbox)**: ao abrir “Ler”, o backend baixa o arquivo para `server/storage/cache/hqs/`, valida, extrai páginas e gera `manifest.json`. As próximas leituras usam cache local.
- O link do Dropbox é normalizado para download direto (`dl=1`).
- Se o Dropbox retornar HTML (link inválido/pasta/bloqueio), o backend reporta erro em vez de tratar como imagem/HQ.

**Observação:** em hospedagens com disco efêmero, o cache de `server/storage/` pode ser recriado após redeploy; os arquivos locais versionados em `server/assets/` permanecem.

## Estrutura do projeto

```text
.
├── server/                 # API Express, auth, regras, seed, serviços
│   ├── assets/             # logo, catálogo, capas locais
│   └── src/
│       ├── routes/         # auth, catálogo, capas, HQ, leitor, admin
│       └── services/       # download/cache, extração de páginas, empréstimos
├── web/                    # Frontend React + Vite + Tailwind
│   └── src/
│       ├── components/     # banner, cards, modais, leitor HQ, tabela
│       └── pages/          # catálogo, área do leitor, painel admin
├── docs/screenshots/       # capturas de tela
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

## Banco de dados

Tabelas originais mantidas:
- `usuario`
- `leitor`
- `livro`
- `emprestimo`

Tabela auxiliar:
- `livro_midia` (`isbn`, `serie`, `capa_url`, `arquivo_url`, `nome_arquivo`) — guarda metadados de mídia sem alterar o esquema original.

O seed cria/ajusta tabelas necessárias e importa o catálogo quando apropriado.

## Como rodar localmente

```bash
npm install
cp .env.example .env
# configure o MySQL no .env
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:3000

Produção/local integrado:

```bash
npm run build
npm start
```

## Publicação

O projeto está preparado para deploy como serviço único (Railway/Render/Docker). O build gera `web/dist` e o Express serve o frontend e a API na mesma porta.

Variáveis importantes em produção:
- `DB_*` (MySQL)
- `DB_SSL=true` (quando necessário)
- `JWT_SECRET` forte
- `COOKIE_SECURE=true` (HTTPS)
- `NODE_ENV=production`
- `HOST=0.0.0.0`

## Segurança

- Não versionar `.env` (contém segredos).
- Rotacionar credenciais expostas em ambientes antigos.
- Cookies de sessão com `httpOnly`; `secure` em produção.
- Validação de entrada e regras de negócio no backend.

## Status da verificação

- Smoke test da API: **19/19 passando**.
- Healthcheck: `GET /api/health` retornando `{"ok":true}`.
- Build do frontend: concluído.
- Deploy Railway: serviço online.
