const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const fs = require('node:fs');
const path = require('node:path');
const { env, ASSETS, STORAGE, WEB_DIST } = require('./env');
const { init } = require('./db');
const { sessao } = require('./auth');
const { semear } = require('./seed');

const app = express();

app.disable('x-powered-by');
// Render/ Railway/Fly ficam atrás de proxy HTTPS; necessário para cookies secure e IP real.
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(sessao);

app.get('/assets/logo.png', (_req, res) => {
  const logo = path.join(ASSETS, 'img', 'logo.png');
  if (!fs.existsSync(logo)) return res.status(404).send('Logo não encontrada.');
  res.type('image/png').send(fs.readFileSync(logo));
});
app.use('/assets/capas', express.static(path.join(ASSETS, 'cache', 'capas')));
app.use('/storage/uploads', express.static(path.join(STORAGE, 'uploads')));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/sessao', (req, res) => res.json({ leitor: req.leitor || null, admin: req.admin || null }));

app.use('/api/catalogo', require('./routes/catalogo'));
app.use('/api/capas', require('./routes/capas'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/leitor', require('./routes/leitor'));
app.use('/api/emprestimos', require('./routes/emprestimos'));
app.use('/api/hq', require('./routes/hq'));
app.use('/api/admin', require('./routes/admin'));

app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get('*', (_req, res) => res.sendFile(path.join(WEB_DIST, 'index.html')));
} else {
  app.get('*', (_req, res) => {
    res.type('html').send('<!doctype html><html><body style="background:#080808;color:#F5F5F5;font-family:sans-serif;padding:40px"><h1 style="color:#FF8C00">Geek World Library</h1><p>API online. Frontend ainda não compilado: rode <code>npm run build</code>.</p></body></html>');
  });
}

app.use((erro, _req, res, _next) => {
  if (erro?.status || erro?.code === 'LIMIT_FILE_SIZE' || erro?.message?.includes('Formato não aceito')) {
    const status = erro.status || 400;
    return res.status(status).json({ erro: erro.message || 'Arquivo inválido.' });
  }
  console.error('[erro]', erro);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

async function iniciar() {
  await init();
  await semear();
  app.listen({ port: env.PORT, host: env.HOST }, () => {
    console.log(`[gwl] servidor ouvindo em ${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });
}

if (require.main === module) {
  iniciar().catch((erro) => {
    console.error('[gwl] falha ao iniciar:', erro);
    process.exit(1);
  });
}

module.exports = app;
