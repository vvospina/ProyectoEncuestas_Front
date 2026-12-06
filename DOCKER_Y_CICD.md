# Guía de Docker, CI/CD y Merge hacia `main` — Frontend (`ProyectoEncuestas_Front`)

Esta guía explica cómo cualquier integrante del equipo puede ejecutar el frontend de **Encuestas UE** en local (con Angular CLI o Docker) y cómo realizar el merge hacia `main`.

---

## 1. Ejecutar en modo desarrollo (Angular CLI)

1. Clona el repositorio e instala dependencias:
   ```bash
   git clone https://github.com/vvospina/ProyectoEncuestas_Front.git
   cd ProyectoEncuestas_Front/encuestas-ue
   npm ci
   ```
2. Crea tus archivos locales de entorno a partir de la plantilla (**nunca** se suben a Git):
   ```bash
   cp src/environment/environment.example.ts src/environment/environment.ts
   cp src/environment/environment.example.ts src/environment/environment.development.ts
   ```
   Completa los valores de `firebaseConfig` del proyecto Firebase del equipo.
3. Inicia el servidor de desarrollo:
   ```bash
   npm start
   ```

---

## 2. Levantar el Frontend en local con Docker (Nginx producción)

1. En la raíz del repositorio (`ProyectoEncuestas_Front/`), crea un archivo `.env` (**ignorado por Git**) con las credenciales de Firebase:
   ```env
   FRONTEND_PORT=8083
   FRONTEND_API_URL=/api
   FIREBASE_API_KEY=tu_api_key_firebase
   FIREBASE_AUTH_DOMAIN=tu-proyecto.firebaseapp.com
   FIREBASE_PROJECT_ID=tu-proyecto
   FIREBASE_STORAGE_BUCKET=tu-proyecto.firebasestorage.app
   FIREBASE_MESSAGING_SENDER_ID=000000000000
   FIREBASE_APP_ID=1:000000000000:web:xxxxxxxx
   ```
2. Construye y levanta el contenedor:
   ```bash
   docker compose up -d --build
   ```
   *(Para correr Frontend + Backend + PostgreSQL juntos desde imágenes publicadas en Docker Hub, usa `docker-compose.prod.yml` del repositorio `Proyecto_Encuestas`).*
3. Abre `http://localhost:8083`.

---

## 3. Pipeline CI/CD automático (`.github/workflows/ci-docker.yml`)

Cada `push` o `pull_request` ejecuta 3 etapas obligatorias:
1. **Guardián de `.env`, `environment.ts` y secretos:** bloquea el pipeline si alguien sube `.env`, `environment.ts` real o claves API expuestas.
2. **Compilación, auditoría y pruebas:** `npm ci`, `npm audit --omit=dev --audit-level=high`, generación temporal de `environment.ts` desde GitHub Secrets/Variables, pruebas unitarias (`ng test`) y `ng build --configuration production`.
3. **Docker Build & Push a Docker Hub:**
   - **Pull Request:** solo valida el `Dockerfile` (no publica).
   - **Push a `integracion-y-dockerizacion` / `develop`:** publica `:integracion-y-dockerizacion` y `:sha-<commit>`.
   - **Push / Merge a `main`:** publica `:main`, `:sha-<commit>` y `:latest`.
   - **Tag semántico (`v1.0.0`):** publica `:1.0.0` y `:1.0`.

---

## 4. Cómo hacer el Merge hacia `main` (Flujo recomendado)

### Opción A — Pull Request en GitHub (Recomendado)
1. Verifica que tu rama esté actualizada con `main`:
   ```bash
   git fetch origin
   git merge origin/main
   git push origin integracion-y-dockerizacion
   ```
2. Abre el Pull Request en GitHub (**base:** `main` ← **compare:** `integracion-y-dockerizacion`), o créalo desde consola con GitHub CLI:
   ```bash
   gh pr create --base main --head integracion-y-dockerizacion --title "Integración UI UE, analítica por grupo/salón, seguridad y CI/CD Docker" --fill
   ```
3. Verifica que los 3 checks de GitHub Actions estén en **verde (✓)**.
4. Haz clic en **Merge pull request → Confirm merge**.

### Opción B — Merge directo por consola (solo si `main` no tiene regla de protección)
```bash
git checkout main
git pull origin main
git merge --no-ff integracion-y-dockerizacion
git push origin main
```
