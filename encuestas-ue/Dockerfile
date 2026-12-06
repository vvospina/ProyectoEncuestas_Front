# Stage 1: Compilación Angular 22 (Node 22 Alpine)
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Argumentos de compilación inyectados desde .env vía docker-compose (cero secretos en imagen versionada)
ARG API_URL=/api
ARG FIREBASE_API_KEY=""
ARG FIREBASE_AUTH_DOMAIN=""
ARG FIREBASE_PROJECT_ID=""
ARG FIREBASE_STORAGE_BUCKET=""
ARG FIREBASE_MESSAGING_SENDER_ID=""
ARG FIREBASE_APP_ID=""

RUN node -e 'const fs=require("fs");const e={production:true,apiUrl:process.env.API_URL||"/api",firebaseConfig:{apiKey:process.env.FIREBASE_API_KEY||"",authDomain:process.env.FIREBASE_AUTH_DOMAIN||"",projectId:process.env.FIREBASE_PROJECT_ID||"",storageBucket:process.env.FIREBASE_STORAGE_BUCKET||"",messagingSenderId:process.env.FIREBASE_MESSAGING_SENDER_ID||"",appId:process.env.FIREBASE_APP_ID||""}};fs.mkdirSync("src/environment",{recursive:true});fs.writeFileSync("src/environment/environment.ts","export const environment = "+JSON.stringify(e,null,2)+";\n");'

RUN npm run build -- --configuration production

# Stage 2: Runtime ultraligero Nginx Alpine
FROM nginx:alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/encuestas-ue/browser /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
