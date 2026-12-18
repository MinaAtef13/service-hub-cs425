FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/notifications/package.json apps/notifications/package.json
RUN npm install
COPY apps/notifications apps/notifications
RUN npm run build -w @service-hub/notifications
CMD ["npm","run","start","-w","@service-hub/notifications"]
