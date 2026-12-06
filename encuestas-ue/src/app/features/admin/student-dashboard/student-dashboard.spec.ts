import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EncuestasService } from '../../../core/services/encuestas.service';
import { StudentDashboard } from './student-dashboard';

describe('StudentDashboard (Análisis por grupo, salón y filtros)', () => {
  let fixture: ComponentFixture<StudentDashboard>;
  const reporteMock = {
    groupBy: 'academicGroup' as const,
    availableFilters: {
      academicGroups: ['Grupo A'],
      classrooms: ['Salón 302'],
      careers: ['Ingeniería de Software'],
      semesters: [6],
      surveys: [{ surveyId: 10, title: 'Encuesta de bienvenida', status: 1 }],
    },
    summary: {
      totalStudents: 2,
      activeGroups: 1,
      totalResponses: 1,
      avgParticipation: 50,
    },
    groups: [
      {
        key: 'Grupo A',
        label: 'Grupo A',
        studentCount: 2,
        respondedStudents: 1,
        totalResponses: 1,
        pendingCount: 1,
        participationRate: 50,
        surveys: [
          {
            surveyId: 10,
            title: 'Encuesta de bienvenida',
            closeDate: null,
            responsesCount: 1,
            pendingStudents: 1,
            participationRate: 50,
          },
        ],
        students: [
          {
            id: 1,
            name: 'Ana Gómez',
            email: 'ana@uniempresarial.edu.co',
            career: 'Ingeniería de Software',
            semester: 6,
            academicGroup: 'Grupo A',
            classroom: 'Salón 302',
            answeredCount: 1,
            pendingCount: 0,
          },
        ],
      },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StudentDashboard],
      providers: [
        provideRouter([]),
        {
          provide: EncuestasService,
          useValue: {
            obtenerAnaliticaGrupos: () => of(reporteMock),
            obtenerDashboardEstudiante: () =>
              of({
                student: { id: 1, name: 'Ana Gómez', email: 'ana@uniempresarial.edu.co' },
                answeredSurveys: [
                  {
                    surveyId: 10,
                    surveyTitle: 'Encuesta de bienvenida',
                    submittedAt: '2026-01-15T12:00:00.000Z',
                    details: [{ questionId: 1, questionText: '¿Cómo te fue?', answer: 'Muy bien' }],
                  },
                ],
                pendingSurveys: [],
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(StudentDashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('muestra los segmentos agrupados y permite ver el detalle de un integrante', async () => {
    expect(fixture.nativeElement.textContent).toContain('Grupo A');
    expect(fixture.nativeElement.textContent).toContain('Encuesta de bienvenida');
    expect(fixture.nativeElement.textContent).toContain('50%');

    const memberBtn = fixture.nativeElement.querySelector('.member-row') as HTMLButtonElement;
    memberBtn.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Muy bien');
  });
});
