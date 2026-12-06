import { Component, inject, OnInit, signal } from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import Swal from 'sweetalert2';
import { EncuestasService, CrearEncuestaPayload, mensajeError } from '../../../../core/services/encuestas.service';
import { Encuesta } from '../../../../shared/models/encuesta.models';
import { EstadoEncuestaAdmin, ESTADOS_ENCUESTA_ADMIN } from '../../../../shared/models/estado-encuesta-admin.model';
import { Pregunta, TipoPregunta, TIPOS_PREGUNTA } from '../../../../shared/models/pregunta.model';
import { UeLoaderComponent } from '../../../../shared/ui/ue-loader/ue-loader';
import { UeDatePickerComponent } from '../../../../shared/ui/ue-date-picker/ue-date-picker';
import {
  fechaNoAnteriorAHoyValidator,
  formatearTextoLinea,
  formatearTextoMultilinea,
  MAX_LONGITUD_OPCION,
  MAX_OPCIONES_PREGUNTA,
  MIN_OPCIONES_PREGUNTA,
  obtenerFechaHoyLocal,
  obtenerLetraOpcion,
  opcionesSeleccionMultipleValidator,
  parsearOpcionesLimpias,
  textoLimpioValidator,
} from './survey-form.validators';

/** Sirve para crear una encuesta y, si la ruta trae un ID, para editar un borrador. */
@Component({
  selector: 'app-create-survey',
  imports: [ReactiveFormsModule, UeLoaderComponent, UeDatePickerComponent],
  templateUrl: './create-survey.html',
  styleUrl: './create-survey.scss',
})
export class CreateSurvey implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly encuestasService = inject(EncuestasService);

  private readonly encuestaId = this.route.snapshot.paramMap.get('id');
  private encuestaOriginal: Encuesta | null = null;
  protected readonly modoEdicion = this.encuestaId !== null;
  protected readonly fechaMinimaHoy = obtenerFechaHoyLocal();

  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly estados = ESTADOS_ENCUESTA_ADMIN;
  protected readonly tiposPregunta = TIPOS_PREGUNTA;
  protected readonly minOpciones = MIN_OPCIONES_PREGUNTA;
  protected readonly maxOpciones = MAX_OPCIONES_PREGUNTA;
  protected readonly maxLongitudOpcion = MAX_LONGITUD_OPCION;

  protected readonly surveyForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [textoLimpioValidator(5, 150)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [textoLimpioValidator(5, 500)],
    }),
    status: new FormControl<EstadoEncuestaAdmin>('BORRADOR', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    closeDate: new FormControl('', {
      nonNullable: true,
      validators: [fechaNoAnteriorAHoyValidator()],
    }),
    questions: new FormArray([this.createQuestion()]),
  });

  ngOnInit(): void {
    if (this.encuestaId) {
      this.cargarEncuesta(this.encuestaId);
    }
  }

  private cargarEncuesta(id: string): void {
    this.encuestasService.obtenerEncuestaPorId(id).subscribe({
      next: (encuesta) => {
        if (encuesta.estado !== 'BORRADOR') {
          Swal.fire('No se puede editar', 'Solo se pueden editar encuestas en borrador.', 'info');
          this.router.navigate(['/admin/surveys', id]);
          return;
        }

        this.encuestaOriginal = encuesta;
        this.surveyForm.patchValue({
          title: encuesta.titulo,
          description: encuesta.descripcion ?? '',
          closeDate: encuesta.fechaCierre ? new Date(encuesta.fechaCierre).toLocaleDateString('en-CA') : '',
        });

        this.questions.clear();
        encuesta.preguntas.forEach((pregunta) => this.questions.push(this.createQuestion(pregunta)));
        if (encuesta.preguntas.length === 0) {
          this.questions.push(this.createQuestion());
        }
      },
      error: (err) => {
        Swal.fire('Encuesta no disponible', mensajeError(err, 'No pudimos cargar la encuesta.'), 'error');
        this.router.navigate(['/admin/surveys']);
      },
    });
  }

  get questions(): FormArray {
    return this.surveyForm.controls.questions;
  }

  getOpciones(entrada: string | readonly string[] | undefined): string[] {
    return parsearOpcionesLimpias(entrada);
  }

  getOptionsArray(questionIndex: number): FormArray<FormControl<string>> {
    return this.questions.at(questionIndex).get('options') as FormArray<FormControl<string>>;
  }

  letraOpcion(optionIndex: number): string {
    return obtenerLetraOpcion(optionIndex);
  }

  addOption(questionIndex: number): void {
    const arr = this.getOptionsArray(questionIndex);
    if (arr.length >= this.maxOpciones) return;
    arr.push(new FormControl('', { nonNullable: true }));
    this.saved.set(false);
  }

  removeOption(questionIndex: number, optionIndex: number): void {
    const arr = this.getOptionsArray(questionIndex);
    if (arr.length <= this.minOpciones) return;
    arr.removeAt(optionIndex);
    arr.markAsTouched();
    this.saved.set(false);
  }

  formatearOpcion(questionIndex: number, optionIndex: number): void {
    const ctrl = this.getOptionsArray(questionIndex)?.at(optionIndex);
    if (ctrl) {
      ctrl.setValue(formatearTextoLinea(ctrl.value));
    }
  }

  onOptionEnter(event: Event, questionIndex: number, optionIndex: number): void {
    event.preventDefault();
    this.formatearOpcion(questionIndex, optionIndex);
    const arr = this.getOptionsArray(questionIndex);
    if (optionIndex === arr.length - 1 && arr.length < this.maxOpciones) {
      this.addOption(questionIndex);
    }
  }

  isOptionDuplicated(questionIndex: number, optionIndex: number): boolean {
    const arr = this.getOptionsArray(questionIndex);
    const actual = formatearTextoLinea(arr.at(optionIndex)?.value).toLowerCase();
    if (!actual) return false;
    let count = 0;
    for (const ctrl of arr.controls) {
      if (formatearTextoLinea(ctrl.value).toLowerCase() === actual) {
        count++;
      }
    }
    return count > 1;
  }

  formatearTitulo(): void {
    const ctrl = this.surveyForm.controls.title;
    ctrl.setValue(formatearTextoLinea(ctrl.value));
  }

  formatearDescripcion(): void {
    const ctrl = this.surveyForm.controls.description;
    ctrl.setValue(formatearTextoMultilinea(ctrl.value));
  }

  formatearPregunta(index: number): void {
    const ctrl = this.questions.at(index)?.get('text');
    if (ctrl && typeof ctrl.value === 'string') {
      ctrl.setValue(formatearTextoLinea(ctrl.value));
    }
  }

  formatearOpciones(index: number): void {
    const arr = this.getOptionsArray(index);
    arr.controls.forEach((ctrl) => ctrl.setValue(formatearTextoLinea(ctrl.value)));
  }

  isQuestionInvalid(index: number): boolean {
    const control = this.questions.at(index)?.get('text');
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  isOptionsInvalid(index: number): boolean {
    const group = this.questions.at(index);
    const control = group?.get('options');
    return !!(group && group.invalid && !this.isQuestionInvalid(index) && (control?.dirty || control?.touched || group.touched));
  }

  createQuestion(pregunta?: Pregunta): FormGroup {
    const opcionesActivas = (pregunta?.opciones ?? [])
      .filter((opcion) => opcion.estado === 'ACTIVA')
      .map((o) => o.texto);

    const valoresIniciales =
      pregunta?.tipo === 'SELECCION_MULTIPLE' && opcionesActivas.length >= this.minOpciones
        ? opcionesActivas
        : ['', ''];

    const optionsArray = new FormArray<FormControl<string>>(
      valoresIniciales.map((texto) => new FormControl(texto, { nonNullable: true })),
    );

    return new FormGroup(
      {
        id: new FormControl<string | null>(pregunta?.id ?? null),
        text: new FormControl(pregunta?.texto ?? '', {
          nonNullable: true,
          validators: [textoLimpioValidator(5, 500)],
        }),
        type: new FormControl<TipoPregunta>(pregunta?.tipo ?? 'ESCALA', {
          nonNullable: true,
          validators: [Validators.required],
        }),
        required: new FormControl(pregunta?.requerida ?? true, { nonNullable: true }),
        status: new FormControl<'ACTIVA' | 'INACTIVA'>(pregunta?.estado ?? 'ACTIVA', { nonNullable: true }),
        options: optionsArray,
      },
      { validators: opcionesSeleccionMultipleValidator },
    );
  }

  addQuestion(): void {
    this.questions.push(this.createQuestion());
    this.saved.set(false);
  }

  removeQuestion(index: number): void {
    if (this.questions.length === 1) return;
    this.questions.removeAt(index);
    this.saved.set(false);
  }

  cancel(): void {
    this.router.navigate(['/admin/surveys']);
  }

  save(): void {
    this.formatearTitulo();
    this.formatearDescripcion();
    this.questions.controls.forEach((_, idx) => {
      this.formatearPregunta(idx);
      this.formatearOpciones(idx);
    });

    if (this.surveyForm.invalid) {
      this.surveyForm.markAllAsTouched();
      this.saved.set(false);
      this.errorMessage.set('Revisa los campos marcados en rojo antes de guardar la encuesta.');
      return;
    }

    this.saving.set(true);
    this.saved.set(false);
    this.errorMessage.set(null);

    const closeDate = this.surveyForm.controls.closeDate.value.trim();
    const payload: CrearEncuestaPayload = {
      titulo: formatearTextoLinea(this.surveyForm.controls.title.value),
      descripcion: formatearTextoMultilinea(this.surveyForm.controls.description.value),
      estado: this.surveyForm.controls.status.value,
      fechaCierre: closeDate ? new Date(`${closeDate}T23:59:59`).toISOString() : null,
      preguntas: this.questions.controls.map((question, index) => ({
        id: question.get('id')?.value ?? undefined,
        texto: formatearTextoLinea(question.get('text')?.value),
        tipo: question.get('type')?.value,
        requerida: question.get('required')?.value,
        displayOrder: index + 1,
        estado: question.get('status')?.value,
        opciones:
          question.get('type')?.value === 'SELECCION_MULTIPLE'
            ? this.getOpciones(question.get('options')?.value)
            : undefined,
      })),
    };

    const original = this.encuestaOriginal;
    const guardado = original
      ? this.encuestasService.guardarEdicion(original, payload)
      : this.encuestasService.crearEncuesta(payload);

    guardado.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.set(true);
        void Swal.fire({
          icon: 'success',
          title: original ? 'Cambios guardados' : 'Encuesta guardada',
          text: 'Recargando y volviendo a la página principal...',
          timer: 1100,
          timerProgressBar: true,
          showConfirmButton: false,
          allowOutsideClick: false,
        }).finally(() => {
          window.location.assign('/admin/dashboard');
        });
      },
      error: (err) => {
        console.error('Error al guardar la encuesta', err);
        this.saving.set(false);
        this.errorMessage.set(mensajeError(err, 'No pudimos guardar la encuesta. Intenta de nuevo.'));
      },
    });
  }
}
