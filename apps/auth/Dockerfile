FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/auth/package.json apps/auth/package.json
RUN npm install
COPY apps/auth apps/auth
RUN npm run build -w @service-hub/auth
CMD ["npm","run","start","-w","@service-hub/auth"]
