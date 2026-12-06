import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ChatSummaryRequest, ChatSummaryResponse } from '../../../../shared/models/chat.model';
import { ChatService } from '../../../../core/services/chat.service';
import { ResumenIa } from './summary-ia';

describe('ResumenIa', () => {
  let fixture: ComponentFixture<ResumenIa>;
  const respuesta: ChatSummaryResponse = {
    period: { from: '2026-03-01', to: '2026-03-01' },
    hasData: true,
    summary: 'Resumen narrativo de las respuestas.',
    surveys: [{
      surveyId: 7,
      title: 'Encuesta de bienestar',
      totalSubmissions: 12,
      participation: 61.25,
      averageScore: 4.333,
    }],
  };
  const chatService = {
    getSummary: vi.fn((_request: ChatSummaryRequest) => of(respuesta)),
  };

  beforeEach(async () => {
    chatService.getSummary.mockReset();
    chatService.getSummary.mockReturnValue(of(respuesta));
    await TestBed.configureTestingModule({
      imports: [ResumenIa],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ResumenIa);
    fixture.detectChanges();
  });

  it('accepts 31 inclusive days and rejects longer ranges', () => {
    fixture.componentInstance.fechaDesde.set('2026-03-01');
    fixture.componentInstance.fechaHasta.set('2026-03-31');
    expect(fixture.componentInstance.errorFechas()).toBeNull();
    expect(fixture.componentInstance.puedeGenerar()).toBe(true);

    fixture.componentInstance.fechaHasta.set('2026-04-01');
    fixture.detectChanges();
    expect(fixture.componentInstance.errorFechas()).toBe('El rango no puede superar 31 días.');

    fixture.componentInstance.generarResumen();
    expect(chatService.getSummary).not.toHaveBeenCalled();
  });

  it('shows backend narrative and exact survey figures', () => {
    fixture.componentInstance.fechaDesde.set('2026-03-01');
    fixture.componentInstance.fechaHasta.set('2026-03-01');
    fixture.componentInstance.enfoque.set('Participación');
    fixture.componentInstance.generarResumen();
    fixture.detectChanges();

    expect(chatService.getSummary).toHaveBeenCalledWith({
      from: '2026-03-01',
      to: '2026-03-01',
      focus: 'Participación',
    });
    expect(fixture.nativeElement.textContent).toContain('Resumen narrativo de las respuestas.');
    expect(fixture.nativeElement.textContent).toContain('12');
    expect(fixture.nativeElement.textContent).toContain('61.25%');
    expect(fixture.nativeElement.textContent).toContain('4.333');
  });

  it('shows only the no-data message when the backend reports no data', () => {
    chatService.getSummary.mockReturnValue(of({
      ...respuesta,
      hasData: false,
      summary: 'No hay respuestas para este periodo.',
      surveys: [],
    }));
    fixture.componentInstance.generarResumen();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No hay respuestas para este periodo.');
    expect(fixture.nativeElement.querySelector('.summary-ai__table-wrap')).toBeNull();
  });

  it('does not request a summary when the focus exceeds 300 characters', () => {
    fixture.componentInstance.enfoque.set('x'.repeat(301));
    fixture.detectChanges();

    expect(fixture.componentInstance.puedeGenerar()).toBe(false);
    fixture.componentInstance.generarResumen();
    expect(chatService.getSummary).not.toHaveBeenCalled();
  });
});
