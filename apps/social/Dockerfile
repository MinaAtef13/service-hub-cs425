FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/social/package.json apps/social/package.json
RUN npm install
COPY apps/social apps/social
RUN npm run build -w @service-hub/social
CMD ["npm","run","start","-w","@service-hub/social"]
