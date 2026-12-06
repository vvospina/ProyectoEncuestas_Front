import { FormArray, FormControl, FormGroup } from '@angular/forms';
import {
  fechaNoAnteriorAHoyValidator,
  formatearTextoLinea,
  formatearTextoMultilinea,
  obtenerLetraOpcion,
  opcionesSeleccionMultipleValidator,
  parsearOpcionesLimpias,
  textoLimpioValidator,
} from './survey-form.validators';

describe('survey-form.validators', () => {
  it('formatea espacios sobrantes en una linea y multiples lineas', () => {
    expect(formatearTextoLinea('  Evaluación   de   Clima  ')).toBe('Evaluación de Clima');
    expect(formatearTextoMultilinea('  Linea 1  \r\n\r\n\r\n  Linea 2  ')).toBe('Linea 1\n\nLinea 2');
    expect(parsearOpcionesLimpias('  Opción  A \n\n  Opción B  ')).toEqual(['Opción A', 'Opción B']);
  });

  it('rechaza textos de solo espacios o menores al minimo', () => {
    const val = textoLimpioValidator(5, 150);
    expect(val(new FormControl('     '))).toEqual({ required: true });
    expect(val(new FormControl('  abc  '))).toEqual({
      minlength: { requiredLength: 5, actualLength: 3 },
    });
    expect(val(new FormControl('  Encuesta válida  '))).toBeNull();
  });

  it('rechaza fechas menores a hoy y permite hoy o futuras', () => {
    const validator = fechaNoAnteriorAHoyValidator(() => '2026-12-05');
    expect(validator(new FormControl('2026-12-04'))).toEqual({ fechaPasada: true });
    expect(validator(new FormControl('2025-01-01'))).toEqual({ fechaPasada: true });
    expect(validator(new FormControl('2026-02-30'))).toEqual({ fechaInvalida: true });
    expect(validator(new FormControl('2026-12-05'))).toBeNull();
    expect(validator(new FormControl('2026-12-10'))).toBeNull();
    expect(validator(new FormControl(''))).toBeNull();
  });

  it('exige minimo 2 opciones, sin duplicadas y maximo 300 caracteres en Seleccion Multiple', () => {
    const crearGrupo = (type: string, options: string) =>
      new FormGroup(
        {
          type: new FormControl(type),
          options: new FormControl(options),
        },
        { validators: opcionesSeleccionMultipleValidator },
      );

    expect(crearGrupo('SELECCION_MULTIPLE', 'Solo una').errors).toEqual({
      minimoOpciones: { required: 2, actual: 1 },
    });
    expect(crearGrupo('SELECCION_MULTIPLE', 'Sí\n  sí  ').errors).toEqual({
      opcionesDuplicadas: true,
    });
    expect(crearGrupo('SELECCION_MULTIPLE', `A\n${'x'.repeat(301)}`).errors).toEqual({
      opcionMuyLarga: { max: 300 },
    });
    expect(crearGrupo('SELECCION_MULTIPLE', 'Opción A\nOpción B').errors).toBeNull();
    expect(crearGrupo('ABIERTA', '').errors).toBeNull();
  });

  it('genera letras A, B, C, D... y valida opciones en FormArray individual', () => {
    expect(obtenerLetraOpcion(0)).toBe('A');
    expect(obtenerLetraOpcion(3)).toBe('D');
    expect(obtenerLetraOpcion(25)).toBe('Z');
    expect(obtenerLetraOpcion(26)).toBe('AA');

    const grupoValido = new FormGroup(
      {
        type: new FormControl('SELECCION_MULTIPLE'),
        options: new FormArray([
          new FormControl('  Primera  '),
          new FormControl('Segunda'),
          new FormControl('Tercera'),
        ]),
      },
      { validators: opcionesSeleccionMultipleValidator },
    );
    expect(grupoValido.errors).toBeNull();
    expect(parsearOpcionesLimpias(grupoValido.controls.options.value)).toEqual([
      'Primera',
      'Segunda',
      'Tercera',
    ]);
  });
});
