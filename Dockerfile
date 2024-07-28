# Docker deployment - TODO: test this properly

FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

# TODO: add health check
# HEALTHCHECK --interval=30s --timeout=3s \
#   CMD node -e "require('http').get('http://localhost:3000/health', (r) => {r.statusCode === 200 ? process.exit(0) : process.exit(1)})"

EXPOSE 3000

CMD ["npm", "start"]
