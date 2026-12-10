# ---- build stage ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
# The schema must be present before npm ci, because "postinstall" runs prisma generate.
COPY prisma ./prisma
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- runtime stage ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# node_modules is copied from the build stage because the Prisma CLI (migrations)
# and tsx (seed script) are needed at container start.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package*.json ./
COPY prisma ./prisma
EXPOSE 4000
# Apply migrations, seed demo data (idempotent), then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts && node dist/server.js"]
