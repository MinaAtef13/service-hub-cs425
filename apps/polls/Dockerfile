FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/polls/package.json apps/polls/package.json
RUN npm install
COPY apps/polls apps/polls
RUN npm run build -w @service-hub/polls
CMD ["npm","run","start","-w","@service-hub/polls"]
