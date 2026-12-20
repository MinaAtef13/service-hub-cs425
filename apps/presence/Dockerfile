FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/presence/package.json apps/presence/package.json
RUN npm install
COPY apps/presence apps/presence
RUN npm run build -w @service-hub/presence
CMD ["npm","run","start","-w","@service-hub/presence"]
