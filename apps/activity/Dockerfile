FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/activity/package.json apps/activity/package.json
RUN npm install
COPY apps/activity apps/activity
RUN npm run build -w @service-hub/activity
CMD ["npm","run","start","-w","@service-hub/activity"]
