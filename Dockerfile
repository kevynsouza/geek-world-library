# Build do frontend + instalação das dependências
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY web/package.json ./web/
COPY server/package.json ./server/
RUN npm ci

COPY . .
RUN npm run build

# Imagem final: apenas o necessário para rodar o Express
FROM node:22-alpine
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

COPY package.json package-lock.json ./
COPY web/package.json ./web/
COPY server/package.json ./server/
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/web/dist ./web/dist
COPY server ./server
RUN mkdir -p server/storage/uploads server/storage/cache

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
