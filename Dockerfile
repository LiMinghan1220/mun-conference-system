FROM node:18-alpine

RUN apk add --no-cache python3 make g++ sqlite-dev && ln -sf python3 /usr/bin/python

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --omit=dev && apk del python3 make g++ sqlite-dev

COPY src/ ./src/
COPY public/ ./public/
RUN mkdir -p data uploads

VOLUME ["/app/data", "/app/uploads"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/api/health', r => {process.exit(r.statusCode === 200 ? 0 : 1)})"

CMD ["node", "src/server.js"]
