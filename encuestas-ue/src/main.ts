import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

/**
 * Tras un despliegue, una pestaña abierta con la versión anterior pide fragmentos (chunks)
 * que ya no existen (404). En ese caso se recarga una sola vez para tomar la versión nueva.
 */
const CLAVE_RECARGA_CHUNK = 'ue-chunk-reload';

window.addEventListener('unhandledrejection', (event) => {
  const mensaje = String((event.reason as { message?: string })?.message ?? event.reason ?? '');
  const esErrorDeChunk =
    mensaje.includes('Failed to fetch dynamically imported module') ||
    mensaje.includes('Importing a module script failed');

  if (!esErrorDeChunk) return;

  const ultimaRecarga = Number(sessionStorage.getItem(CLAVE_RECARGA_CHUNK) ?? 0);
  if (Date.now() - ultimaRecarga < 30_000) return; // evita bucles de recarga

  sessionStorage.setItem(CLAVE_RECARGA_CHUNK, String(Date.now()));
  window.location.reload();
});

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
