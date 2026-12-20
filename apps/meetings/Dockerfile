FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/meetings/package.json apps/meetings/package.json
RUN npm install
COPY apps/meetings apps/meetings
RUN npm run build -w @service-hub/meetings
CMD ["npm","run","start","-w","@service-hub/meetings"]
