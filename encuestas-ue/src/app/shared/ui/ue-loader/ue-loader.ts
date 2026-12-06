import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  OnDestroy,
  ViewChild,
} from '@angular/core';

const DEFAULT_STEPS = [
  'Conectando con Uniempresarial...',
  'Verificando sesión institucional...',
  'Preparando tu portal de encuestas...',
];

/**
 * Loader institucional Uniempresarial con ola líquida senoidal en vivo
 * usando CSS clip-path: polygon(...) (inmune al bug de <base href="/"> en Angular),
 * doble ola con profundidad, burbujas ascendentes, mensajes dinámicos y porcentaje real.
 */
@Component({
  selector: 'app-ue-loader',
  standalone: true,
  templateUrl: './ue-loader.html',
  styleUrl: './ue-loader.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UeLoaderComponent implements AfterViewInit, OnDestroy {
  readonly message = input<string>('');
  readonly subtitle = input<string>('Fundación Universitaria Empresarial · Portal de Encuestas');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly fullscreen = input<boolean>(false);

  @ViewChild('frontFill') private frontFillRef?: ElementRef<HTMLDivElement>;
  @ViewChild('backFill') private backFillRef?: ElementRef<HTMLDivElement>;
  @ViewChild('progressBar') private progressBarRef?: ElementRef<HTMLDivElement>;
  @ViewChild('percentText') private percentTextRef?: ElementRef<HTMLSpanElement>;
  @ViewChild('stepText') private stepTextRef?: ElementRef<HTMLSpanElement>;

  private frameId: number | null = null;
  private progress = 8;
  private phase = 0;
  private lastTimestamp = 0;

  ngAfterViewInit(): void {
    this.renderFrame();
    if (typeof requestAnimationFrame === 'function') {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  ngOnDestroy(): void {
    if (this.frameId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
  }

  private applyStaticFullState(): void {
    const fullPoly = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
    if (this.frontFillRef) this.frontFillRef.nativeElement.style.clipPath = fullPoly;
    if (this.backFillRef) this.backFillRef.nativeElement.style.clipPath = fullPoly;
    if (this.progressBarRef) this.progressBarRef.nativeElement.style.width = '100%';
    if (this.percentTextRef) this.percentTextRef.nativeElement.textContent = '100%';
    if (this.stepTextRef) {
      this.stepTextRef.nativeElement.textContent = this.message() || DEFAULT_STEPS[2];
    }
  }

  private buildWavePolygon(levelPct: number, phase: number, amplitudePct: number, frequency: number): string {
    const steps = 20;
    const points: string[] = [];

    for (let i = 0; i <= steps; i++) {
      const ratio = i / steps;
      const x = (ratio * 100).toFixed(1);
      const yVal = Math.max(0, Math.min(100, levelPct + Math.sin(ratio * Math.PI * frequency + phase) * amplitudePct));
      points.push(`${x}% ${yVal.toFixed(1)}%`);
    }

    points.push('100% 100%', '0% 100%');
    return `polygon(${points.join(', ')})`;
  }

  private resolveStepLabel(pct: number): string {
    const custom = this.message().trim();
    if (custom) {
      return custom;
    }
    if (pct < 35) return DEFAULT_STEPS[0];
    if (pct < 72) return DEFAULT_STEPS[1];
    return DEFAULT_STEPS[2];
  }

  private renderFrame(): void {
    const pct = Math.min(100, Math.round(this.progress));
    // El logo oficial ocupa visualmente ~16%..84% vertical dentro del cuadrado
    const levelPct = 84 - (this.progress / 100) * 70;
    const amplitude = pct >= 98 ? 0.6 : 3.4;

    const frontPoly = this.buildWavePolygon(levelPct, this.phase, amplitude, 2.4);
    const backPoly = this.buildWavePolygon(levelPct - 2.2, -this.phase * 0.8 + 1.4, amplitude * 1.15, 2.0);

    if (this.frontFillRef) {
      this.frontFillRef.nativeElement.style.clipPath = frontPoly;
    }
    if (this.backFillRef) {
      this.backFillRef.nativeElement.style.clipPath = backPoly;
    }
    if (this.progressBarRef) {
      this.progressBarRef.nativeElement.style.width = `${pct}%`;
    }
    if (this.percentTextRef) {
      this.percentTextRef.nativeElement.textContent = `${pct}%`;
    }
    if (this.stepTextRef) {
      this.stepTextRef.nativeElement.textContent = this.resolveStepLabel(pct);
    }
  }

  private readonly tick = (timestamp: number): void => {
    const deltaSec = this.lastTimestamp ? Math.min(0.05, (timestamp - this.lastTimestamp) / 1000) : 0.016;
    this.lastTimestamp = timestamp;

    // Llena de 0% a 100% en ~1.7 segundos independientemente de la tasa de refresco (60Hz / 120Hz)
    this.progress += deltaSec * 58;
    if (this.progress > 106) {
      this.progress = 4;
    }

    // Ondulación fluida constante
    this.phase += deltaSec * 7.5;

    this.renderFrame();
    this.frameId = requestAnimationFrame(this.tick);
  };
}
