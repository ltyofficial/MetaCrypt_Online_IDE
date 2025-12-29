##### builder
FROM node:18-bullseye AS build
WORKDIR /app/RuoYi-Vue3

# Install deps first to pull Linux optional binaries
COPY RuoYi-Vue3/package.json ./
RUN npm config set registry https://registry.npmmirror.com \
  && npm cache clean --force \
  && npm install

# Copy source then patch native deps
COPY RuoYi-Vue3/ ./
RUN npm install @rollup/rollup-linux-x64-gnu sass-embedded-linux-x64 --no-save \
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

  location / {
    try_files $uri $uri/ /index.html;
  }
}
EOF
