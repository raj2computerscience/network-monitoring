# ---------- Build Frontend ----------
FROM node:20 AS frontend-build

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm install

COPY frontend .
RUN npm run build


# ---------- Backend ----------
FROM node:20

WORKDIR /app/backend

# Install nmap (needed by your app)
RUN apt-get update && apt-get install -y nmap && rm -rf /var/lib/apt/lists/*

COPY backend/package*.json ./
RUN npm install

COPY backend .

# Create public folder
RUN mkdir public

# Copy frontend build
COPY --from=frontend-build /app/frontend/dist /app/backend/public

EXPOSE 4000

CMD ["npm", "start"]