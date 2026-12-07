import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { institutionalEmailValidator } from '../../../core/auth/institutional-email.validator';
import { RouterLink } from '@angular/router';
import { UeLoaderComponent } from '../../../shared/ui/ue-loader/ue-loader';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, UeLoaderComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  auth = inject(AuthService);

  // Controla si la contraseña se ve como texto o como puntitos.
  mostrarPassword = signal(false);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, institutionalEmailValidator]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.auth.loginWithEmail(email, password);
  }

  reenviarVerificacion(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.auth.resendVerificationEmail(email, password);
  }

  loginConMicrosoft(): void {
    this.auth.loginWithMicrosoft();
  }

  alternarPassword(): void {
    this.mostrarPassword.update((valorActual) => !valorActual);
  }
}