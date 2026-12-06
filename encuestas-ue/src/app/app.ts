import { Component, computed, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  RouteConfigLoadEnd,
  RouteConfigLoadStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from './core/auth/auth.service';
import { UeLoaderComponent } from './shared/ui/ue-loader/ue-loader';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, UeLoaderComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('encuestas-ue');
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly loadingChunk = signal(false);
  private readonly bootSplashActive = signal(true);

  protected readonly showGlobalLoader = computed(
    () => !this.auth.authReady() || this.bootSplashActive() || this.loadingChunk(),
  );

  constructor() {
    // Ventana mínima suave solo al arrancar la app para completar el llenado líquido
    const bootTimer = setTimeout(() => this.bootSplashActive.set(false), 1850);

    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof RouteConfigLoadStart) {
        this.loadingChunk.set(true);
      } else if (
        event instanceof RouteConfigLoadEnd ||
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        this.loadingChunk.set(false);
      }
    });

    if (typeof window === 'undefined') {
      clearTimeout(bootTimer);
      this.bootSplashActive.set(false);
    }
  }
}
