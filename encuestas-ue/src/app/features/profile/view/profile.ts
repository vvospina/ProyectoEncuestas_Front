import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { UeLoaderComponent } from '../../../shared/ui/ue-loader/ue-loader';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink, UeLoaderComponent],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class ProfileComponent {
  auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly perfil = this.auth.userProfile;

  protected readonly nombre = computed(() => {
    const fromBackend = this.perfil()?.name?.trim();
    const fromFirebase = this.auth.currentUser()?.displayName?.trim();
    return fromBackend || fromFirebase || '(sin nombre)';
  });

  protected readonly miembroDesde = computed(() => {
    const iso = this.perfil()?.createdAt;
    if (!iso) return 'Reciente';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Reciente';
    return date.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  });

  /** Evita que un admin sea enviado a /user/profile y viceversa. */
  protected get editProfilePath(): string {
    return this.router.url.startsWith('/admin') ? '/admin/profile/edit' : '/user/profile/edit';
  }
}
