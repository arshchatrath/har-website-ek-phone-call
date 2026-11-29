# Playwright image ships Chromium + its Linux deps, version-matched to package.json.
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV PORT=3000 BROWSER=chromium NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.js"]
