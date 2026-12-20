FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/chat/package.json apps/chat/package.json
RUN npm install
COPY apps/chat apps/chat
RUN npm run build -w @service-hub/chat
CMD ["npm","run","start","-w","@service-hub/chat"]
