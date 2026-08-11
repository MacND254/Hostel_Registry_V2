# syntax=docker/dockerfile:1

# Build the browser application once, then serve it from the API container.
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Keep the runtime image small: it only contains the production API and built UI.
FROM node:22-alpine AS production
WORKDIR /app/backend

ENV NODE_ENV=production
ENV FRONTEND_DIST_DIR=/app/public

COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY backend/ ./
COPY --from=frontend-build /app/frontend/dist /app/public

EXPOSE 8080

CMD ["node", "server.js"]
