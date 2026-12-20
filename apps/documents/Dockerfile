FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/documents/package.json apps/documents/package.json
RUN npm install
COPY apps/documents apps/documents
RUN npm run build -w @service-hub/documents
CMD ["npm","run","start","-w","@service-hub/documents"]
