FROM node:25-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine

RUN apk add --no-cache bind-tools \
    && rm /etc/nginx/conf.d/default.conf \
    && sed -i 's/worker_processes  auto;/worker_processes 1;/' /etc/nginx/nginx.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/calculator.conf /etc/nginx/conf.d/calculator.conf
COPY docker-entrypoint.sh /docker-entrypoint-calculator.sh
RUN chmod +x /docker-entrypoint-calculator.sh

ENTRYPOINT ["/docker-entrypoint-calculator.sh"]
CMD ["nginx", "-g", "daemon off;"]
