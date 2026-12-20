FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/votes/package.json apps/votes/package.json
RUN npm install
COPY apps/votes apps/votes
RUN npm run build -w @service-hub/votes
CMD ["npm","run","start","-w","@service-hub/votes"]
