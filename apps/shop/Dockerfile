FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/shop/package.json apps/shop/package.json
RUN npm install
COPY apps/shop apps/shop
RUN npm run build -w @service-hub/shop
CMD ["npm","run","start","-w","@service-hub/shop"]
