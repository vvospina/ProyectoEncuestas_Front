import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ChatService } from '../../../core/services/chat.service';
import { EncuestasService } from '../../../core/services/encuestas.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        {
          provide: EncuestasService,
          useValue: {
            listarEncuestas: () => of([]),
            obtenerEstadisticas: () => of(null),
          },
        },
        {
          provide: ChatService,
          useValue: { getSummary: () => of(null) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('switches to the AI summary without replacing the existing dashboard', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Resumen general');

    const summaryTab = fixture.nativeElement.querySelector('#tab-resumen-ia') as HTMLButtonElement;
    summaryTab.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Resumen de encuestas con IA');
    expect(fixture.nativeElement.textContent).toContain('Las respuestas abiertas se procesan con un servicio externo de IA');
  });
});
