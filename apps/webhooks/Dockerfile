FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/webhooks/package.json apps/webhooks/package.json
RUN npm install
COPY apps/webhooks apps/webhooks
RUN npm run build -w @service-hub/webhooks
CMD ["npm","run","start","-w","@service-hub/webhooks"]
