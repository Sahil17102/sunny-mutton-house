FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/client/package.json apps/client/package.json
RUN npm ci
COPY apps/backend apps/backend
RUN npm run build --workspace @sunny-mutton/backend
ENV NODE_ENV=production
EXPOSE 5000
CMD ["npm", "run", "start", "--workspace", "@sunny-mutton/backend"]
