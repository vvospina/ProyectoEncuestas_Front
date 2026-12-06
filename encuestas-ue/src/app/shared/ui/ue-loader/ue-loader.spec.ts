import { TestBed } from '@angular/core/testing';
import { UeLoaderComponent } from './ue-loader';

describe('UeLoaderComponent', () => {
  it('aplica clip-path polygon senoidal en vivo y muestra barra, porcentaje y subtítulo', () => {
    const fixture = TestBed.createComponent(UeLoaderComponent);
    fixture.componentRef.setInput('message', 'Cargando encuestas');
    fixture.componentRef.setInput('fullscreen', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const frontFill = el.querySelector('.logo-fill-wrapper--front') as HTMLElement;
    const backFill = el.querySelector('.logo-fill-wrapper--back') as HTMLElement;

    expect(el.querySelector('.status-label')?.textContent?.trim()).toBe('Cargando encuestas');
    expect(el.querySelector('.status-percent')?.textContent?.trim()).toMatch(/^\d+%$/);
    expect(el.querySelector('.status-subtitle')?.textContent).toContain('Portal de Encuestas');
    expect(frontFill.style.clipPath).toContain('polygon(');
    expect(backFill.style.clipPath).toContain('polygon(');

    fixture.destroy();
  });

  it('usa mensajes rotativos institucionales cuando no se pasa mensaje personalizado', () => {
    const fixture = TestBed.createComponent(UeLoaderComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.status-label')?.textContent?.trim()).toContain('Uniempresarial');

    fixture.destroy();
  });

  it('aplica clase fullscreen y burbujas animadas', () => {
    const fixture = TestBed.createComponent(UeLoaderComponent);
    fixture.componentRef.setInput('fullscreen', true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.ue-loader-host')?.classList.contains('ue-loader-host--fullscreen')).toBe(true);
    expect(el.querySelectorAll('.bubble').length).toBe(3);

    fixture.destroy();
  });
});
