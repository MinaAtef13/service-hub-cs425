FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/timelogs/package.json apps/timelogs/package.json
RUN npm install
COPY apps/timelogs apps/timelogs
RUN npm run build -w @service-hub/timelogs
CMD ["npm","run","start","-w","@service-hub/timelogs"]
