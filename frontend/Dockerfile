FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx/nginx-unprivileged:stable-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/40-vyora-env.sh /docker-entrypoint.d/40-vyora-env.sh
COPY --from=builder /app/dist /usr/share/nginx/html

USER root
RUN apk upgrade --no-cache && \
    chmod +x /docker-entrypoint.d/40-vyora-env.sh && \
    chown -R nginx:nginx /usr/share/nginx/html/env-config.js
USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
