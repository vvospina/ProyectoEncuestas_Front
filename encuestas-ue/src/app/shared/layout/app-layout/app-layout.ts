import { Component, signal } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ChatWidget } from '../../chat-widget/chat-widget';

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ChatWidget],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.scss',
})
export class AppLayout {
  protected readonly sidebarOpen = signal(false);
  protected readonly closingSession = signal(false);

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
  ) {}

  get profilePath(): string {
    return this.isAdminSection ? '/admin/profile' : '/user/profile';
  }
  
  get isAdminSection(): boolean {
    return this.router.url.startsWith('/admin');
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  logout(): void {
    if (this.closingSession()) return;
    this.closingSession.set(true);
    this.closeSidebar();
    void this.authService.logout();
  }
}