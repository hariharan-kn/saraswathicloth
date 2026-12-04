# Saraswathi Cloth — production image
# Node 24 LTS (built-in node:sqlite needs Node 22.13+)
FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/app/data

# Install only production dependencies first (better build caching)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# The database and uploaded photos live here — mount a persistent volume at /app/data
RUN mkdir -p /app/data/uploads
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
