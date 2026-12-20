FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/reports/package.json apps/reports/package.json
RUN npm install
COPY apps/reports apps/reports
RUN npm run build -w @service-hub/reports
CMD ["npm","run","start","-w","@service-hub/reports"]
