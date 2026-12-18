FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/tasks/package.json apps/tasks/package.json
RUN npm install
COPY apps/tasks apps/tasks
RUN npm run build -w @service-hub/tasks
CMD ["npm","run","start","-w","@service-hub/tasks"]
