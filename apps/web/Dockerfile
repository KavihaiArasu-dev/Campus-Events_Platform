FROM node:24-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/

RUN npm ci --workspace=packages/shared --workspace=apps/web --include-workspace-root

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

ARG VITE_API_URL=http://localhost:4000/api/v1
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build --workspace=packages/shared && npm run build --workspace=apps/web

FROM nginxinc/nginx-unprivileged:alpine AS runtime
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 5173
CMD ["sh", "-c", "sed -i 's/listen  *8080;/listen 5173;/g' /etc/nginx/conf.d/default.conf && sed -i 's/try_files .*/try_files \\$uri \\$uri\\/ \\/index.html;/g' /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
