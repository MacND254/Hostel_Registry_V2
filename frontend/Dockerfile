# Build stage
FROM node:22-alpine as build-stage

WORKDIR /app

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

COPY package*.json ./

RUN npm install

COPY . .

RUN npm run build

# Production stage
FROM nginx:alpine as production-stage

ENV NGINX_ENVSUBST_FILTER=BACKEND_HOST

COPY --from=build-stage /app/dist /usr/share/nginx/html

# Use template so envsubst can replace $BACKEND_HOST at startup
COPY nginx.conf /etc/nginx/templates/default.conf.template

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

