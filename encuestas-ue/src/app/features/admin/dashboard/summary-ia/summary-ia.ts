import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatService } from '../../../../core/services/chat.service';
import {
  ChatSummaryResponse,
  MAX_CHAT_FOCUS_LENGTH,
} from '../../../../shared/models/chat.model';
import { UeLoaderComponent } from '../../../../shared/ui/ue-loader/ue-loader';

const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;
const MAX_DIAS_INCLUSIVOS = 31;

@Component({
  selector: 'app-resumen-ia',
  standalone: true,
  imports: [FormsModule, UeLoaderComponent],
  templateUrl: './summary-ia.html',
  styleUrl: './summary-ia.scss',
})
export class ResumenIa {
  private readonly chatService = inject(ChatService);
  private readonly hoy = this.fechaLocal(new Date());

  readonly fechaDesde = signal(this.hoy);
  readonly fechaHasta = signal(this.hoy);
  readonly enfoque = signal('');
  readonly maxEnfoque = MAX_CHAT_FOCUS_LENGTH;
  readonly cargando = signal(false);
  readonly errorMensaje = signal<string | null>(null);
  readonly resultado = signal<ChatSummaryResponse | null>(null);
  readonly errorFechas = computed(() => this.validarRango());
  readonly puedeGenerar = computed(() =>
    !this.cargando()
    && !this.errorFechas()
    && this.enfoque().length <= this.maxEnfoque,
  );

  generarResumen(): void {
    if (!this.puedeGenerar()) return;

    const enfoque = this.enfoque().trim();
    const solicitud = {
      from: this.fechaDesde(),
      to: this.fechaHasta(),
      ...(enfoque ? { focus: enfoque } : {}),
    };

    this.errorMensaje.set(null);
    this.resultado.set(null);
    this.cargando.set(true);
    this.chatService.getSummary(solicitud).subscribe({
      next: (resultado) => {
        this.resultado.set(resultado);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorMensaje.set(
          error instanceof Error ? error.message : 'No pudimos generar el resumen. Intenta de nuevo.',
        );
        this.cargando.set(false);
      },
    });
  }

  private validarRango(): string | null {
    const desde = this.fechaDesde();
    const hasta = this.fechaHasta();
    if (!desde || !hasta) return 'Selecciona las fechas de inicio y fin.';
    if (desde > hasta) return 'La fecha final debe ser igual o posterior a la fecha inicial.';

    const inicio = Date.parse(`${desde}T00:00:00.000Z`);
    const fin = Date.parse(`${hasta}T00:00:00.000Z`);
    if (!Number.isFinite(inicio) || !Number.isFinite(fin)) return 'Selecciona fechas válidas.';

    const dias = (fin - inicio) / MILISEGUNDOS_POR_DIA + 1;
    return dias > MAX_DIAS_INCLUSIVOS ? 'El rango no puede superar 31 días.' : null;
  }

  private fechaLocal(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }
}
