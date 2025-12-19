##### builder
FROM node:18-bullseye AS build
WORKDIR /app/RuoYi-Vue3

# 先装依赖，确保拉取 Linux 对应的可选依赖
COPY RuoYi-Vue3/package.json RuoYi-Vue3/package-lock.json ./
RUN npm cache clean --force \
  && npm install

# 再拷贝源码并补装缺失的原生包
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

  location /api/ {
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
