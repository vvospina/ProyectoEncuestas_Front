import { TestBed } from '@angular/core/testing';
import { UeDatePickerComponent } from './ue-date-picker';

describe('UeDatePickerComponent', () => {
  it('abre el calendario y deshabilita fechas anteriores a minDate', () => {
    const fixture = TestBed.createComponent(UeDatePickerComponent);
    fixture.componentRef.setInput('minDate', '2026-12-10');
    fixture.componentInstance.writeValue('2026-12-15');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.ue-date-picker__field') as HTMLElement).click();
    fixture.detectChanges();

    expect(el.querySelector('.ue-calendar')).toBeTruthy();
    const pastDay = el.querySelector('button[aria-label="2026-12-05"]') as HTMLButtonElement;
    const futureDay = el.querySelector('button[aria-label="2026-12-18"]') as HTMLButtonElement;
    expect(pastDay.disabled).toBe(true);
    expect(futureDay.disabled).toBe(false);

    let selected = '';
    fixture.componentInstance.registerOnChange((val) => (selected = val));
    futureDay.click();
    fixture.detectChanges();

    expect(selected).toBe('2026-12-18');
    expect(el.querySelector('.ue-calendar')).toBeNull();
  });

  it('permite seleccionar fecha con atajo rápido y limpiarla', () => {
    const fixture = TestBed.createComponent(UeDatePickerComponent);
    fixture.componentRef.setInput('minDate', '2026-12-05');
    fixture.detectChanges();

    let current = '';
    fixture.componentInstance.registerOnChange((val) => (current = val));

    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.ue-date-picker__field') as HTMLElement).click();
    fixture.detectChanges();

    const chips = Array.from(el.querySelectorAll('.ue-calendar__chip')) as HTMLButtonElement[];
    // "+7 días" -> 2026-12-12
    chips[1].click();
    fixture.detectChanges();
    expect(current).toBe('2026-12-12');

    (el.querySelector('.ue-date-picker__clear') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(current).toBe('');
  });
});
