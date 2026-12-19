FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production TARAZARA_HOST=0.0.0.0 PORT=4173 TARAZARA_DATA=/data/demo.json
RUN mkdir -p /data && chown node:node /data
COPY package.json server.mjs store.mjs fixtures.mjs ./
COPY public/ ./public/
USER node
EXPOSE 4173
CMD ["node", "server.mjs"]
