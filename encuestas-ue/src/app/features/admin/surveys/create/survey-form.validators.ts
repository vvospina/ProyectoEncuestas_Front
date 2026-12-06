import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const MAX_OPCIONES_PREGUNTA = 50;
export const MIN_OPCIONES_PREGUNTA = 2;
export const MAX_LONGITUD_OPCION = 300;

/** Devuelve la fecha local de hoy en formato YYYY-MM-DD (sin desfase UTC). */
export function obtenerFechaHoyLocal(referencia: Date = new Date()): string {
  const year = referencia.getFullYear();
  const month = String(referencia.getMonth() + 1).padStart(2, '0');
  const day = String(referencia.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Limpia espacios al inicio/fin y colapsa espacios múltiples internos en una sola línea. */
export function formatearTextoLinea(valor: string | null | undefined): string {
  return (valor ?? '').trim().replace(/\s+/g, ' ');
}

/** Limpia cada línea de un bloque de texto y limita saltos en blanco consecutivos. */
export function formatearTextoMultilinea(valor: string | null | undefined): string {
  return (valor ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((linea) => linea.trim().replace(/[ \t]+/g, ' '))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Convierte un índice base 0 en etiqueta de letra estilo cuestionario (0 -> A, 1 -> B, 26 -> AA). */
export function obtenerLetraOpcion(indice: number): string {
  let n = Math.max(0, Math.floor(indice));
  let resultado = '';
  do {
    resultado = String.fromCharCode(65 + (n % 26)) + resultado;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return resultado;
}

/** Convierte una lista de opciones (string[] o texto multilínea) en entradas limpias sin vacías. */
export function parsearOpcionesLimpias(
  entrada: string | readonly (string | null | undefined)[] | null | undefined,
): string[] {
  if (typeof entrada === 'string') {
    return entrada
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((linea) => formatearTextoLinea(linea))
      .filter(Boolean);
  }
  if (Array.isArray(entrada)) {
    return entrada.map((item) => formatearTextoLinea(item)).filter(Boolean);
  }
  return [];
}

/** Valida obligatoriedad y longitud sobre el texto ya formateado (evita cadenas de solo espacios). */
export function textoLimpioValidator(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value : '';
    const limpio = formatearTextoLinea(raw);
    if (!limpio) {
      return { required: true };
    }
    if (limpio.length < min) {
      return { minlength: { requiredLength: min, actualLength: limpio.length } };
    }
    if (limpio.length > max) {
      return { maxlength: { requiredLength: max, actualLength: limpio.length } };
    }
    return null;
  };
}

/** Valida que la fecha YYYY-MM-DD (si se ingresa) sea válida y no anterior al día de hoy. */
export function fechaNoAnteriorAHoyValidator(
  obtenerHoy: () => string = () => obtenerFechaHoyLocal(),
): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value.trim() : '';
    if (!raw) {
      return null; // La fecha de cierre es opcional
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return { fechaInvalida: true };
    }
    const [y, m, d] = raw.split('-').map(Number);
    const fecha = new Date(y, m - 1, d);
    const esFechaReal =
      fecha.getFullYear() === y && fecha.getMonth() === m - 1 && fecha.getDate() === d;
    if (!esFechaReal) {
      return { fechaInvalida: true };
    }
    if (raw < obtenerHoy()) {
      return { fechaPasada: true };
    }
    return null;
  };
}

/** Valida opciones cuando la pregunta es de Selección Múltiple (mínimo 2, máximo 50, <=300 chars, sin duplicadas). */
export function opcionesSeleccionMultipleValidator(group: AbstractControl): ValidationErrors | null {
  const tipo = group.get('type')?.value;
  if (tipo !== 'SELECCION_MULTIPLE') {
    return null;
  }

  const opciones = parsearOpcionesLimpias(group.get('options')?.value);
  if (opciones.length < MIN_OPCIONES_PREGUNTA) {
    return { minimoOpciones: { required: MIN_OPCIONES_PREGUNTA, actual: opciones.length } };
  }
  if (opciones.length > MAX_OPCIONES_PREGUNTA) {
    return { maximoOpciones: { max: MAX_OPCIONES_PREGUNTA, actual: opciones.length } };
  }
  if (opciones.some((o) => o.length > MAX_LONGITUD_OPCION)) {
    return { opcionMuyLarga: { max: MAX_LONGITUD_OPCION } };
  }

  const vistas = new Set<string>();
  for (const opcion of opciones) {
    const clave = opcion.toLowerCase();
    if (vistas.has(clave)) {
      return { opcionesDuplicadas: true };
    }
    vistas.add(clave);
  }

  return null;
}
