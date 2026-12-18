FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/gateway/package.json apps/gateway/package.json
RUN npm install
COPY apps/gateway apps/gateway
RUN npm run build -w @service-hub/gateway
CMD ["npm","run","start","-w","@service-hub/gateway"]
