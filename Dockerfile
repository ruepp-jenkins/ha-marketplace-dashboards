# The same checks run locally and in Jenkins:  docker build --target check .
FROM node:24-alpine AS check
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run check

FROM check AS release
USER node
CMD ["node", "scripts/release.mjs"]
