FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/projects/package.json apps/projects/package.json
RUN npm install
COPY apps/projects apps/projects
RUN npm run build -w @service-hub/projects
CMD ["npm","run","start","-w","@service-hub/projects"]
