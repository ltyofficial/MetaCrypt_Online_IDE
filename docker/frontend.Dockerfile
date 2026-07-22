##### builder
FROM node:18-bullseye AS build
WORKDIR /app/RuoYi-Vue3

# Install deps using the committed lockfile shipped with the release package.
COPY RuoYi-Vue3/package.json RuoYi-Vue3/package-lock.json RuoYi-Vue3/.npmrc ./
RUN npm cache clean --force \
  && npm install

# Copy source then patch native deps
COPY RuoYi-Vue3/ ./
RUN rm -rf dist \
  && npm install @rollup/rollup-linux-x64-gnu sass-embedded-linux-x64 --no-save \
  && npm run build:prod

##### runtime
FROM nginx:stable-alpine
COPY --from=build /app/RuoYi-Vue3/dist/ /usr/share/nginx/html/
COPY docker/frontend-nginx.conf /etc/nginx/conf.d/default.conf
