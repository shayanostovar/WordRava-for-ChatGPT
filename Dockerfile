FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src/ src/
COPY contracts/ contracts/
COPY scripts/generate-registry.mjs scripts/generate-registry.mjs
RUN npm run build && npm run registry:check && ./node_modules/.bin/tsc --noEmit false --outDir dist
RUN npm prune --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production PORT=3100 WORDRAVA_UNIVERSAL_DISCOVERY_ENABLED=false
WORKDIR /app
COPY --from=build /app/node_modules/ ./node_modules/
COPY --from=build /app/dist/ ./dist/
COPY --from=build /app/package.json ./
COPY --from=build /app/contracts/ ./contracts/
USER node
EXPOSE 3100
CMD ["node", "dist/server.js"]

