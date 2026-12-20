FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/comments/package.json apps/comments/package.json
RUN npm install
COPY apps/comments apps/comments
RUN npm run build -w @service-hub/comments
CMD ["npm","run","start","-w","@service-hub/comments"]
