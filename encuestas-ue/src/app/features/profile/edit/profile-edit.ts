import { Component, ElementRef, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthService } from '../../../core/auth/auth.service';
import { comprimirImagenABase64 } from '../../../shared/utils/imagen.util';
import {
  formatearTextoLinea,
  formatearTextoMultilinea,
  textoLimpioValidator,
} from '../../admin/surveys/create/survey-form.validators';
import { UeLoaderComponent } from '../../../shared/ui/ue-loader/ue-loader';

const TIPOS_IMAGEN_PERMITIDOS = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_TAMANO_FOTO_BYTES = 5 * 1024 * 1024; // 5 MB antes de comprimir

export const PROGRAMAS_UNIEMPRESARIAL = [
  'Ingeniería de Software',
  'Administración de Empresas',
  'Negocios Internacionales',
  'Finanzas y Comercio Exterior',
  'Marketing',
  'Ingeniería Industrial',
  'Diseño de Producto',
  'Comunicación Social',
  'Docente / Administrativo',
];

@Component({
  selector: 'app-profile-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, UeLoaderComponent],
  templateUrl: './profile-edit.html',
  styleUrl: './profile-edit.scss',
})
export class ProfileEditComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  auth = inject(AuthService);

  @ViewChild('cameraVideo') private cameraVideoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('cameraCanvas') private cameraCanvasRef?: ElementRef<HTMLCanvasElement>;

  protected readonly programasSugeridos = PROGRAMAS_UNIEMPRESARIAL;
  protected readonly semestres = Array.from({ length: 12 }, (_, idx) => idx + 1);

  archivoSeleccionado: File | null = null;
  previewFoto = signal<string | null>(null);
  fotoError = signal<string | null>(null);

  // Estado de cámara en vivo (permite tomar foto de cualquier cosa con cámara frontal o trasera)
  camaraAbierta = signal(false);
  camaraError = signal<string | null>(null);
  modoCamara = signal<'user' | 'environment'>('environment');
  private mediaStream: MediaStream | null = null;

  form = this.fb.nonNullable.group({
    nombre: ['', [textoLimpioValidator(3, 150)]],
    bio: ['', [Validators.maxLength(300)]],
    career: ['', [Validators.maxLength(120)]],
    semester: [''],
    studentCode: ['', [Validators.maxLength(30), Validators.pattern(/^[A-Za-z0-9\-_.\s]*$/)]],
    phone: ['', [Validators.maxLength(20), Validators.pattern(/^[0-9+\-()\s]*$/)]],
    academicGroup: ['', [Validators.maxLength(60)]],
    classroom: ['', [Validators.maxLength(60)]],
  });

  constructor() {
    this.auth.errorMessage.set(null);
    this.auth.profileUpdateSuccess.set(false);

    const perfil = this.auth.userProfile();
    const displayName = perfil?.name?.trim() || this.auth.currentUser()?.displayName?.trim() || '';

    this.form.setValue({
      nombre: displayName,
      bio: perfil?.bio ?? '',
      career: perfil?.career ?? '',
      semester: perfil?.semester ? String(perfil.semester) : '',
      studentCode: perfil?.studentCode ?? '',
      phone: perfil?.phone ?? '',
      academicGroup: perfil?.academicGroup ?? '',
      classroom: perfil?.classroom ?? '',
    });
  }

  ngOnDestroy(): void {
    this.cerrarCamara();
    this.liberarPreviewAnterior();
  }

  /** Evita que un admin sea enviado a /user/profile y viceversa. */
  protected get profilePath(): string {
    return this.router.url.startsWith('/admin') ? '/admin/profile' : '/user/profile';
  }

  /** Ruta principal según el rol activo. */
  protected get homePath(): string {
    return this.router.url.startsWith('/admin') ? '/admin/dashboard' : '/user/available-surveys';
  }

  private liberarPreviewAnterior(): void {
    const actual = this.previewFoto();
    if (actual && actual.startsWith('blob:')) {
      URL.revokeObjectURL(actual);
    }
  }

  formatearNombre(): void {
    const limpio = formatearTextoLinea(this.form.controls.nombre.value);
    if (limpio !== this.form.controls.nombre.value) {
      this.form.controls.nombre.setValue(limpio, { emitEvent: false });
      this.form.controls.nombre.updateValueAndValidity({ emitEvent: false });
    }
  }

  formatearDescripcion(): void {
    const limpio = formatearTextoMultilinea(this.form.controls.bio.value);
    if (limpio !== this.form.controls.bio.value) {
      this.form.controls.bio.setValue(limpio, { emitEvent: false });
    }
  }

  formatearCampoLinea(controlName: 'career' | 'studentCode' | 'phone' | 'academicGroup' | 'classroom'): void {
    const ctrl = this.form.controls[controlName];
    const limpio = formatearTextoLinea(ctrl.value);
    if (limpio !== ctrl.value) {
      ctrl.setValue(limpio, { emitEvent: false });
    }
  }

  onFotoSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    this.fotoError.set(null);
    if (!archivo) return;

    if (!TIPOS_IMAGEN_PERMITIDOS.has(archivo.type)) {
      this.fotoError.set('Solo se permiten imágenes PNG, JPEG o WEBP.');
      input.value = '';
      return;
    }

    if (archivo.size > MAX_TAMANO_FOTO_BYTES) {
      this.fotoError.set('La imagen no puede superar 5 MB.');
      input.value = '';
      return;
    }

    this.cerrarCamara();
    this.liberarPreviewAnterior();
    this.archivoSeleccionado = archivo;
    this.previewFoto.set(URL.createObjectURL(archivo));
  }

  async abrirCamara(facing: 'user' | 'environment' = this.modoCamara()): Promise<void> {
    this.fotoError.set(null);
    this.camaraError.set(null);
    this.cerrarCamara();

    if (!navigator.mediaDevices?.getUserMedia) {
      this.camaraError.set('Tu navegador no permite abrir la cámara directamente.');
      return;
    }

    this.modoCamara.set(facing);
    this.camaraAbierta.set(true);

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
      } catch {
        // Fallback a cualquier cámara disponible (ej. webcam de escritorio)
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      this.mediaStream = stream;
      setTimeout(() => {
        const video = this.cameraVideoRef?.nativeElement;
        if (video) {
          video.srcObject = stream;
          video.play().catch(() => undefined);
        }
      }, 40);
    } catch {
      this.camaraAbierta.set(false);
      this.camaraError.set('No se pudo acceder a la cámara. Verifica los permisos del navegador.');
    }
  }

  async alternarCamara(): Promise<void> {
    const siguiente = this.modoCamara() === 'environment' ? 'user' : 'environment';
    await this.abrirCamara(siguiente);
  }

  capturarFoto(): void {
    const video = this.cameraVideoRef?.nativeElement;
    const canvas = this.cameraCanvasRef?.nativeElement;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) {
      this.camaraError.set('Espera un instante a que la cámara enfoque antes de capturar.');
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          this.fotoError.set('No pudimos capturar la foto. Intenta de nuevo.');
          return;
        }
        const archivo = new File([blob], `captura-ue-${Date.now()}.jpg`, { type: 'image/jpeg' });
        this.liberarPreviewAnterior();
        this.archivoSeleccionado = archivo;
        this.previewFoto.set(URL.createObjectURL(archivo));
        this.cerrarCamara();
      },
      'image/jpeg',
      0.9,
    );
  }

  cerrarCamara(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    this.camaraAbierta.set(false);
  }

  async submit(): Promise<void> {
    this.formatearNombre();
    this.formatearDescripcion();
    this.formatearCampoLinea('career');
    this.formatearCampoLinea('studentCode');
    this.formatearCampoLinea('phone');
    this.formatearCampoLinea('academicGroup');
    this.formatearCampoLinea('classroom');

    if (this.form.invalid || this.fotoError()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    let fotoBase64: string | undefined;
    if (this.archivoSeleccionado) {
      fotoBase64 = await comprimirImagenABase64(this.archivoSeleccionado);
    }

    const semesterNum = raw.semester ? Number(raw.semester) : null;

    const ok = await this.auth.updateUserProfile({
      name: raw.nombre,
      bio: raw.bio || null,
      career: raw.career || null,
      semester: semesterNum && Number.isInteger(semesterNum) ? semesterNum : null,
      studentCode: raw.studentCode || null,
      phone: raw.phone || null,
      academicGroup: raw.academicGroup || null,
      classroom: raw.classroom || null,
      avatarBase64: fotoBase64,
    });

    if (ok) {
      void Swal.fire({
        icon: 'success',
        title: 'Perfil actualizado',
        text: 'Recargando y volviendo a la página principal...',
        timer: 1100,
        timerProgressBar: true,
        showConfirmButton: false,
        allowOutsideClick: false,
      }).finally(() => {
        window.location.assign(this.homePath);
      });
    }
  }
}
