##### builder
FROM node:18-bullseye AS build
WORKDIR /app/RuoYi-Vue3

# Install deps from the committed lockfile for reproducible release builds.
COPY RuoYi-Vue3/package.json RuoYi-Vue3/package-lock.json RuoYi-Vue3/.npmrc ./
RUN npm cache clean --force \
  && npm ci

# Copy source then patch native deps
COPY RuoYi-Vue3/ ./
RUN rm -rf dist \
  && npm install @rollup/rollup-linux-x64-gnu sass-embedded-linux-x64 --no-save \
  && npm run build:prod

##### runtime
FROM nginx:stable-alpine
COPY --from=build /app/RuoYi-Vue3/dist/ /usr/share/nginx/html/
RUN cat > /etc/nginx/conf.d/default.conf <<'EOF'
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  charset utf-8;
  charset_types *;

  location /api/ {
    proxy_pass http://backend:9001/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }

  # Also proxy /dev-api to backend (fallback when VITE_APP_BASE_API not set)
  location /dev-api/ {
    rewrite ^/dev-api/(.*)$ /$1 break;
    proxy_pass http://backend:9001/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }

  # Proxy /prod-api to backend for production builds
  location /prod-api/ {
    rewrite ^/prod-api/(.*)$ /$1 break;
    proxy_pass http://backend:9001/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }

  # HTML and SPA entry should not be cached, otherwise browser may keep
  # referencing outdated hashed bundles after a redeploy.
  location = /index.html {
    add_header Cache-Control "no-store, no-cache, must-revalidate, max-age=0" always;
  }

  # Hashed static assets can be cached aggressively.
  location /static/ {
    expires 1y;
    add_header Cache-Control "public, immutable" always;
    try_files $uri =404;
  }

  location / {
    add_header Cache-Control "no-store, no-cache, must-revalidate, max-age=0" always;
    try_files $uri $uri/ /index.html;
  }
}
EOF
