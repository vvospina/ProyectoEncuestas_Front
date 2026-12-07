import { Injectable, signal, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Auth, User, browserLocalPersistence, OAuthProvider, onAuthStateChanged, setPersistence, signInWithEmailAndPassword,
  signInWithPopup, signOut, createUserWithEmailAndPassword, updateProfile, sendPasswordResetEmail, sendEmailVerification } from 'firebase/auth';
import { firebaseAuth } from '../config/firebase.config';
import { environment } from '../../../environment/environment';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firestoreDb } from '../config/firebase.config';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ChatHistoryService } from '../services/chat-history.service';
import { ALLOWED_EMAIL_DOMAIN, isInstitutionalEmail } from './institutional-email.validator';
const ROL_ADMIN = 1;
const MENSAJE_DOMINIO_NO_PERMITIDO = `Solo se permiten correos institucionales (@${ALLOWED_EMAIL_DOMAIN}).`;

export interface UserProfileInfo {
  id: number;
  name: string;
  email: string;
  roleId: number;
  avatarBase64?: string | null;
  bio?: string | null;
  career?: string | null;
  semester?: number | null;
  studentCode?: string | null;
  phone?: string | null;
  academicGroup?: string | null;
  classroom?: string | null;
  createdAt?: string;
}

export interface UpdateProfilePayload {
  name: string;
  bio?: string | null;
  career?: string | null;
  semester?: number | null;
  studentCode?: string | null;
  phone?: string | null;
  academicGroup?: string | null;
  classroom?: string | null;
  avatarBase64?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth: Auth = firebaseAuth;
  private http = inject(HttpClient);
  private readonly chatHistory = inject(ChatHistoryService);

  currentUser = signal<User | null>(null);
  userProfile = signal<UserProfileInfo | null>(null);
  errorMessage = signal<string | null>(null);
  photoBase64 = signal<string | null>(null);
  loading = signal(false);
  
  // 1. Declaración de las signals faltantes
  authReady = signal<boolean>(false);
  profileUpdateSuccess = signal<boolean>(false);
  passwordResetSent = signal(false);
  emailVerificationSent = signal<string | null>(null);
  canResendVerification = signal(false);
  userRole = signal<'ADMIN' | 'USER' | null>(null);

  constructor(private router: Router) {
    onAuthStateChanged(this.auth, async (user) => {
      if (!user || !this.correoConfiable(user)) {
        this.currentUser.set(null);
        this.userProfile.set(null);
        this.userRole.set(null);
        this.photoBase64.set(null);
        this.authReady.set(true);
        this.resolverAuthReady();
        return;
      }
      this.currentUser.set(user);
      await this.actualizarRol(user);
      await this.cargarFotoPerfil(user);
      this.authReady.set(true);
      this.resolverAuthReady();
    });
  }

  // 2. Método wrapper para actualizar la signal del rol cuando cambia el Auth State
  private async actualizarRol(user: User | null): Promise<void> {
    if (!user) {
      this.userRole.set(null);
      return;
    }
    const rol = await this.obtenerRol();
    this.userRole.set(rol);
  }
  private resolverAuthReady!: () => void;
  readonly authReadyPromise = new Promise<void>((resolve) => {
    this.resolverAuthReady = resolve;
  });

  private async cargarFotoPerfil(user: User | null): Promise<void> {
    if (!user) {
      this.photoBase64.set(null);
      return;
    }
    const fotoBackend = this.userProfile()?.avatarBase64 ?? null;
    // Si la foto no se puede leer de Firestore, usa la guardada en el backend
    try {
      const snapshot = await getDoc(doc(firestoreDb, 'users', user.uid));
      const fotoFirestore = snapshot.exists() ? (snapshot.data()['photoBase64'] ?? null) : null;
      this.photoBase64.set(fotoFirestore ?? fotoBackend);
    } catch (error) {
      console.error('No se pudo cargar la foto de perfil desde Firestore', error);
      this.photoBase64.set(fotoBackend);
    }
  }

  async updateUserProfile(payload: UpdateProfilePayload): Promise<boolean> {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.profileUpdateSuccess.set(false);
    try {
      const user = this.auth.currentUser;
      if (!user) throw new Error('No hay usuario autenticado.');

      const cleanName = payload.name.trim();
      await updateProfile(user, { displayName: cleanName });

      const perfilActual =
        this.userProfile() ??
        (await firstValueFrom(this.http.get<UserProfileInfo>(`${environment.apiUrl}/users/me`)));

      const body: Record<string, unknown> = {
        name: cleanName,
        bio: payload.bio ?? null,
        career: payload.career ?? null,
        semester: payload.semester ?? null,
        studentCode: payload.studentCode ?? null,
        phone: payload.phone ?? null,
        academicGroup: payload.academicGroup ?? null,
        classroom: payload.classroom ?? null,
      };
      if (payload.avatarBase64) {
        body['avatarBase64'] = payload.avatarBase64;
      }

      await firstValueFrom(this.http.put(`${environment.apiUrl}/users/${perfilActual.id}`, body));

      if (payload.avatarBase64) {
        try {
          await setDoc(
            doc(firestoreDb, 'users', user.uid),
            { photoBase64: payload.avatarBase64, updatedAt: new Date().toISOString() },
            { merge: true },
          );
        } catch (err) {
          console.warn('No se pudo replicar la foto en Firestore; quedó guardada en el servidor.', err);
        }
        this.photoBase64.set(payload.avatarBase64);
      }

      this.userProfile.set({
        ...perfilActual,
        name: cleanName,
        bio: payload.bio ?? null,
        career: payload.career ?? null,
        semester: payload.semester ?? null,
        studentCode: payload.studentCode ?? null,
        phone: payload.phone ?? null,
        academicGroup: payload.academicGroup ?? null,
        classroom: payload.classroom ?? null,
        avatarBase64: payload.avatarBase64 ?? perfilActual.avatarBase64 ?? null,
      });

      this.currentUser.set(user);
      this.profileUpdateSuccess.set(true);
      return true;
    } catch (error) {
      const httpErr = error as { error?: { error?: string } };
      this.errorMessage.set(
        httpErr?.error?.error || 'No pudimos actualizar tu perfil. Revisa los datos e intenta de nuevo.',
      );
      return false;
    } finally {
      this.loading.set(false);
    }
  }

  async loginWithEmail(email: string, password: string): Promise<void> {
    this.errorMessage.set(null);
    this.emailVerificationSent.set(null);
    this.canResendVerification.set(false);
    if (!isInstitutionalEmail(email)) {
      this.errorMessage.set(MENSAJE_DOMINIO_NO_PERMITIDO);
      return;
    }
    this.loading.set(true);
    try {
      await setPersistence(this.auth, browserLocalPersistence);
      const credential = await signInWithEmailAndPassword(this.auth, email.trim().toLowerCase(), password);
      await credential.user.reload();
      if (!credential.user.emailVerified) {
        await signOut(this.auth);
        this.canResendVerification.set(true);
        this.errorMessage.set(
          'Tu correo institucional aún no está verificado. Revisa tu bandeja de entrada o Spam y confirma el enlace.',
        );
        return;
      }
      this.currentUser.set(credential.user);
      await this.afterLogin();
    } catch (error) {
      this.errorMessage.set(this.traducirError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async loginWithMicrosoft(): Promise<void> {
    this.errorMessage.set(null);
    this.emailVerificationSent.set(null);
    this.canResendVerification.set(false);
    this.loading.set(true);
    try {
      const provider = new OAuthProvider('microsoft.com');
      // tenant: solo muestra cuentas del directorio de Microsoft de la universidad
      provider.setCustomParameters({ prompt: 'select_account', tenant: ALLOWED_EMAIL_DOMAIN });

      await setPersistence(this.auth, browserLocalPersistence);
      const credential = await signInWithPopup(this.auth, provider);
      if (!isInstitutionalEmail(credential.user.email)) {
        await signOut(this.auth);
        this.errorMessage.set(MENSAJE_DOMINIO_NO_PERMITIDO);
        return;
      }
      this.currentUser.set(credential.user);
      await this.afterLogin();
    } catch (error) {
      this.errorMessage.set(this.traducirErrorMicrosoft(error));
    } finally {
      this.loading.set(false);
    }
  }

  async resendVerificationEmail(email: string, password: string): Promise<void> {
    this.errorMessage.set(null);
    this.emailVerificationSent.set(null);
    if (!isInstitutionalEmail(email)) {
      this.errorMessage.set(MENSAJE_DOMINIO_NO_PERMITIDO);
      return;
    }
    this.loading.set(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const credential = await signInWithEmailAndPassword(this.auth, normalizedEmail, password);
      await credential.user.reload();
      if (credential.user.emailVerified) {
        this.canResendVerification.set(false);
        this.currentUser.set(credential.user);
        await this.afterLogin();
        return;
      }
      await sendEmailVerification(credential.user);
      await signOut(this.auth);
      this.emailVerificationSent.set(normalizedEmail);
      this.canResendVerification.set(false);
    } catch (error) {
      this.errorMessage.set(this.traducirError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async registerWithEmail(nombre: string, email: string, password: string): Promise<void> {
    this.errorMessage.set(null);
    this.emailVerificationSent.set(null);
    this.canResendVerification.set(false);
    if (!isInstitutionalEmail(email)) {
      this.errorMessage.set(MENSAJE_DOMINIO_NO_PERMITIDO);
      return;
    }
    this.loading.set(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await setPersistence(this.auth, browserLocalPersistence);
      const credential = await createUserWithEmailAndPassword(this.auth, normalizedEmail, password);
      await updateProfile(credential.user, { displayName: nombre.trim() });
      await sendEmailVerification(credential.user);
      await signOut(this.auth);
      this.emailVerificationSent.set(normalizedEmail);
      await this.router.navigate(['/login']);
    } catch (error) {
      this.errorMessage.set(this.traducirErrorRegistro(error));
    } finally {
      this.loading.set(false);
    }
  }

  async sendPasswordReset(email: string): Promise<void> {
    this.errorMessage.set(null);
    this.passwordResetSent.set(false);
    if (!isInstitutionalEmail(email)) {
      this.errorMessage.set(MENSAJE_DOMINIO_NO_PERMITIDO);
      return;
    }
    this.loading.set(true);
    try {
      await sendPasswordResetEmail(this.auth, email.trim().toLowerCase());
      this.passwordResetSent.set(true);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/user-not-found') {
        this.passwordResetSent.set(true);
      } else {
        this.errorMessage.set(this.traducirErrorRecuperacion(error));
      }
    } finally {
      this.loading.set(false);
    }
  }

  private traducirErrorRecuperacion(error: unknown): string {
    const code = (error as { code?: string })?.code ?? '';
    switch (code) {
      case 'auth/invalid-email':
        return 'El correo no tiene un formato válido.';
      case 'auth/too-many-requests':
        return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
      default:
        return 'No pudimos enviar el correo de recuperación. Intenta de nuevo.';
    }
  }

  async logout(): Promise<void> {
    this.loading.set(true);
    try {
      this.chatHistory.clear();
      await signOut(this.auth);
    } catch (error) {
      console.error('Error al cerrar sesión en Firebase:', error);
    } finally {
      this.currentUser.set(null);
      this.userProfile.set(null);
      this.userRole.set(null);
      this.photoBase64.set(null);
      this.errorMessage.set(null);
      this.profileUpdateSuccess.set(false);
      this.loading.set(false);
      window.location.replace('/session-closed');
    }
  }

  async getIdToken(): Promise<string | null> {
    const user = this.auth.currentUser;
    return user ? user.getIdToken() : null;
  }
  /** Revisa el estado real de Firebase al instante, sin depender del signal. */
  tieneSesionActiva(): boolean {
    return !!this.auth.currentUser && this.correoConfiable(this.auth.currentUser);
  }

  /**
   * Firebase marca como "no verificados" los correos institucionales que entran con Microsoft,
   * aunque Microsoft ya comprobó la identidad. Con correo y contraseña se exige la verificación.
   */
  private correoConfiable(user: User): boolean {
    return user.emailVerified || user.providerData.some((p) => p.providerId === 'microsoft.com');
  }

  /** Un usuario inactivado o con dominio no permitido no puede seguir en la aplicación. */
  private async cerrarSesionPorAccesoDenegado(mensaje?: string): Promise<void> {
    this.chatHistory.clear();
    await signOut(this.auth);
    await this.router.navigate(['/login']);
    this.errorMessage.set(mensaje || 'Tu cuenta se encuentra inactiva. Comunícate con el administrador.');
  }

  /** El backend crea al usuario en su primer ingreso; aquí se le deja el nombre completo. */
  private async sincronizarNombre(nombre: string): Promise<void> {
    try {
      const perfil = await firstValueFrom(this.http.get<{ id: number }>(`${environment.apiUrl}/users/me`));
      await firstValueFrom(this.http.put(`${environment.apiUrl}/users/${perfil.id}`, { name: nombre }));
    } catch (error) {
      console.error('No se pudo actualizar el nombre en el backend', error);
    }
  }

  private async afterLogin(): Promise<void> {
    const rol = await this.obtenerRol();
    if (!this.tieneSesionActiva()) return;
    this.userRole.set(rol);

    // Vuelve a la pantalla que pidió antes de iniciar sesión (por ejemplo, un QR)
    const destino = this.router.parseUrl(this.router.url).queryParams['returnUrl'];
    if (this.esRutaInternaSegura(destino, rol)) {
      this.router.navigateByUrl(destino);
      return;
    }

    if (rol === 'ADMIN') {
      this.router.navigate(['/admin/dashboard']);
    } else {
      this.router.navigate(['/user/available-surveys']);
    }
  }

  private esRutaInternaSegura(destino: unknown, rol: 'ADMIN' | 'USER'): destino is string {
    if (typeof destino !== 'string') return false;
    if (!destino.startsWith('/') || destino.startsWith('//') || destino.startsWith('/\\')) {
      return false;
    }
    if (/[\u0000-\u001F\u007F]/.test(destino)) return false;
    if (rol !== 'ADMIN' && destino.startsWith('/admin')) return false;
    return true;
  }

  private async obtenerRol(): Promise<'ADMIN' | 'USER'> {
  try {
    const perfil = await firstValueFrom(
      this.http.get<UserProfileInfo>(`${environment.apiUrl}/users/me`),
    );
    this.userProfile.set(perfil);
    if (!this.photoBase64() && perfil.avatarBase64) {
      this.photoBase64.set(perfil.avatarBase64);
    }
    return perfil.roleId === ROL_ADMIN ? 'ADMIN' : 'USER';
  } catch (error) {
    const httpErr = error as { status?: number; error?: { error?: string } };
    if (httpErr?.status === 403) {
      await this.cerrarSesionPorAccesoDenegado(httpErr.error?.error);
    }
    return 'USER';
  }
}

  private traducirError(error: unknown): string {
    const code = (error as { code?: string })?.code ?? '';
    console.error('Error de autenticación Firebase:', code, error);
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Correo o contraseña incorrectos.';
      case 'auth/too-many-requests':
        return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
      case 'auth/popup-closed-by-user':
        return 'Cerraste la ventana antes de terminar el inicio de sesión.';
      case 'auth/popup-blocked':
        return 'El navegador bloqueó la ventana emergente. Permite popups para este sitio e intenta de nuevo.';
      case 'auth/unauthorized-domain':
        return 'Este dominio (localhost) no está autorizado en Firebase Console → Authentication → Settings → Authorized domains.';
      case 'auth/operation-not-allowed':
        return 'Este método de inicio de sesión aún no está habilitado en Firebase Console → Authentication → Sign-in method.';
      case 'auth/account-exists-with-different-credential':
        return 'Ese correo ya tiene una cuenta con contraseña. Ingresa con tu correo y contraseña.';
      case 'auth/cancelled-popup-request':
        return 'Ya hay una ventana de inicio de sesión abierta.';
      default:
        return code
          ? `No pudimos iniciar sesión (${code}). Intenta de nuevo.`
          : 'No pudimos iniciar sesión. Intenta de nuevo.';
    }
  }

  /**
   * Errores del ingreso con Microsoft. Firebase devuelve auth/invalid-credential también cuando
   * falla la configuración entre Firebase y Azure (por ejemplo, un secreto vencido), así que aquí
   * no se habla de contraseñas. El código AADSTS de Azure viene dentro del mensaje.
   */
  private traducirErrorMicrosoft(error: unknown): string {
    const code = (error as { code?: string })?.code ?? '';
    const mensaje = String((error as { message?: string })?.message ?? '');
    const MENSAJE_CONFIGURACION =
      'No se pudo completar el ingreso con Microsoft por un problema de configuración del portal. ' +
      'Avisa al administrador del sistema; mientras tanto puedes ingresar con tu correo y contraseña.';

    if (/AADSTS(65001|90094|90008)/.test(mensaje)) {
      console.error('Error de autenticación con Microsoft:', code, error);
      return 'La universidad aún no ha autorizado esta aplicación en Microsoft. Avisa al administrador del sistema.';
    }
    if (/AADSTS(50020|500200)/.test(mensaje)) {
      console.error('Error de autenticación con Microsoft:', code, error);
      return `Esa cuenta de Microsoft no pertenece a la universidad. Usa tu cuenta @${ALLOWED_EMAIL_DOMAIN}.`;
    }
    if (code === 'auth/invalid-credential' || /AADSTS\d+/.test(mensaje)) {
      console.error('Error de autenticación con Microsoft:', code, error);
      return MENSAJE_CONFIGURACION;
    }
    return this.traducirError(error);
  }

  private traducirErrorRegistro(error: unknown): string {
    const code = (error as { code?: string })?.code ?? '';
    switch (code) {
      case 'auth/email-already-in-use':
        return 'Ya existe una cuenta con este correo.';
      case 'auth/invalid-email':
        return 'El correo no tiene un formato válido.';
      case 'auth/weak-password':
        return 'La contraseña debe tener al menos 6 caracteres.';
      default:
        return 'No pudimos crear la cuenta. Intenta de nuevo.';
    }
  }
}