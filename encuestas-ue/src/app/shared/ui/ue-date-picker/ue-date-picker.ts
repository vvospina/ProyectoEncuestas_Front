import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  forwardRef,
  HostListener,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const MESES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const DIAS_SEMANA_ES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

interface CalendarDay {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  isDisabled: boolean;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const check = new Date(year, month, day);
  if (check.getFullYear() !== year || check.getMonth() !== month || check.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function todayIsoLocal(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Selector de fecha visual con calendario interactivo en español,
 * bloqueo automático de fechas anteriores a minDate y accesos rápidos.
 */
@Component({
  selector: 'app-ue-date-picker',
  standalone: true,
  templateUrl: './ue-date-picker.html',
  styleUrl: './ue-date-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UeDatePickerComponent),
      multi: true,
    },
  ],
})
export class UeDatePickerComponent implements ControlValueAccessor {
  private readonly hostRef = inject(ElementRef<HTMLElement>);

  readonly inputId = input<string>('ue-date-input');
  readonly minDate = input<string>(todayIsoLocal());
  readonly placeholder = input<string>('Selecciona una fecha en el calendario');
  readonly invalid = input<boolean>(false);

  protected readonly diasSemana = DIAS_SEMANA_ES;
  protected readonly abierto = signal(false);
  protected readonly disabled = signal(false);
  protected readonly valorIso = signal('');

  private readonly hoyIso = todayIsoLocal();
  protected readonly viewYear = signal(new Date().getFullYear());
  protected readonly viewMonth = signal(new Date().getMonth());

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  protected readonly mesTitulo = computed(
    () => `${MESES_ES[this.viewMonth()]} ${this.viewYear()}`,
  );

  protected readonly fechaLegible = computed(() => {
    const parsed = parseIsoDate(this.valorIso());
    if (!parsed) return '';
    return `${String(parsed.day).padStart(2, '0')} de ${MESES_ES[parsed.month].toLowerCase()} de ${parsed.year}`;
  });

  protected readonly puedeIrMesAnterior = computed(() => {
    const min = parseIsoDate(this.minDate());
    if (!min) return true;
    return (
      this.viewYear() > min.year ||
      (this.viewYear() === min.year && this.viewMonth() > min.month)
    );
  });

  protected readonly diasCalendario = computed<CalendarDay[]>(() => {
    const year = this.viewYear();
    const month = this.viewMonth();
    const min = this.minDate();
    const selected = this.valorIso();

    const firstDayOfMonth = new Date(year, month, 1);
    // Lunes = 0 ... Domingo = 6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: CalendarDay[] = [];

    // Días del mes anterior
    for (let i = startOffset - 1; i >= 0; i--) {
      const prevDate = new Date(year, month - 1, daysInPrevMonth - i);
      const iso = toIsoDate(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate());
      cells.push({
        iso,
        day: prevDate.getDate(),
        inCurrentMonth: false,
        isToday: iso === this.hoyIso,
        isSelected: iso === selected,
        isDisabled: Boolean(min && iso < min),
      });
    }

    // Días del mes actual
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(year, month, d);
      cells.push({
        iso,
        day: d,
        inCurrentMonth: true,
        isToday: iso === this.hoyIso,
        isSelected: iso === selected,
        isDisabled: Boolean(min && iso < min),
      });
    }

    // Relleno hasta completar filas de 7 días (42 celdas)
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(year, month + 1, d);
      const iso = toIsoDate(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate());
      cells.push({
        iso,
        day: d,
        inCurrentMonth: false,
        isToday: iso === this.hoyIso,
        isSelected: iso === selected,
        isDisabled: Boolean(min && iso < min),
      });
    }

    return cells;
  });

  writeValue(value: string | null | undefined): void {
    const clean = typeof value === 'string' ? value.trim() : '';
    this.valorIso.set(clean);
    const parsed = parseIsoDate(clean) ?? parseIsoDate(this.minDate());
    if (parsed) {
      this.viewYear.set(parsed.year);
      this.viewMonth.set(parsed.month);
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
    if (isDisabled) {
      this.abierto.set(false);
    }
  }

  protected toggleCalendario(): void {
    if (this.disabled()) return;
    const next = !this.abierto();
    if (next) {
      const ref = parseIsoDate(this.valorIso()) ?? parseIsoDate(this.minDate());
      if (ref) {
        this.viewYear.set(ref.year);
        this.viewMonth.set(ref.month);
      }
    } else {
      this.onTouched();
    }
    this.abierto.set(next);
  }

  protected mesAnterior(): void {
    if (!this.puedeIrMesAnterior()) return;
    if (this.viewMonth() === 0) {
      this.viewMonth.set(11);
      this.viewYear.update((y) => y - 1);
    } else {
      this.viewMonth.update((m) => m - 1);
    }
  }

  protected mesSiguiente(): void {
    if (this.viewMonth() === 11) {
      this.viewMonth.set(0);
      this.viewYear.update((y) => y + 1);
    } else {
      this.viewMonth.update((m) => m + 1);
    }
  }

  protected seleccionarDia(cell: CalendarDay): void {
    if (cell.isDisabled || this.disabled()) return;
    this.actualizarValor(cell.iso);
    this.abierto.set(false);
  }

  protected seleccionarAtajo(diasAdicionales: number): void {
    if (this.disabled()) return;
    const base = parseIsoDate(this.minDate()) ?? parseIsoDate(this.hoyIso)!;
    const target = new Date(base.year, base.month, base.day + diasAdicionales);
    const iso = toIsoDate(target.getFullYear(), target.getMonth(), target.getDate());
    this.viewYear.set(target.getFullYear());
    this.viewMonth.set(target.getMonth());
    this.actualizarValor(iso);
    this.abierto.set(false);
  }

  protected limpiarFecha(event?: Event): void {
    event?.stopPropagation();
    if (this.disabled()) return;
    this.actualizarValor('');
    this.abierto.set(false);
  }

  private actualizarValor(iso: string): void {
    this.valorIso.set(iso);
    this.onChange(iso);
    this.onTouched();
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.abierto()) return;
    const target = event.target as Node | null;
    if (target && !this.hostRef.nativeElement.contains(target)) {
      this.abierto.set(false);
      this.onTouched();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.abierto()) {
      this.abierto.set(false);
      this.onTouched();
    }
  }
}
