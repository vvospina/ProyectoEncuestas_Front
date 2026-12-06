export interface EstudianteDashboard {
  id: number;
  name: string;
  email: string;
  career?: string | null;
  semester?: number | null;
  academicGroup?: string | null;
  classroom?: string | null;
}

export interface DetalleRespuestaDashboard {
  questionId: number;
  questionText: string;
  answer: string;
}

export interface EncuestaRespondidaDashboard {
  surveyId: number;
  surveyTitle: string;
  submittedAt: string;
  details: DetalleRespuestaDashboard[];
}

export interface EncuestaPendienteDashboard {
  surveyId: number;
  title: string;
  closeDate?: string | null;
}

export interface DashboardEstudiante {
  student: EstudianteDashboard;
  answeredSurveys: EncuestaRespondidaDashboard[];
  pendingSurveys: EncuestaPendienteDashboard[];
}

export type DimensionAgrupacion = 'academicGroup' | 'classroom' | 'career' | 'semester';

export interface FiltrosAnaliticaGrupos {
  groupBy?: DimensionAgrupacion;
  surveyId?: string;
  academicGroup?: string;
  classroom?: string;
  career?: string;
  semester?: string;
}

export interface EstudianteGrupoAnalitica {
  id: number;
  name: string;
  email: string;
  career: string | null;
  semester: number | null;
  academicGroup: string | null;
  classroom: string | null;
  answeredCount: number;
  pendingCount: number;
}

export interface EncuestaGrupoAnalitica {
  surveyId: number;
  title: string;
  closeDate?: string | null;
  responsesCount: number;
  pendingStudents: number;
  participationRate: number;
}

export interface GrupoAnalitica {
  key: string;
  label: string;
  studentCount: number;
  respondedStudents: number;
  totalResponses: number;
  pendingCount: number;
  participationRate: number;
  surveys: EncuestaGrupoAnalitica[];
  students: EstudianteGrupoAnalitica[];
}

export interface ReporteAnaliticaGrupos {
  groupBy: DimensionAgrupacion;
  availableFilters: {
    academicGroups: string[];
    classrooms: string[];
    careers: string[];
    semesters: number[];
    surveys: { surveyId: number; title: string; status: number }[];
  };
  summary: {
    totalStudents: number;
    activeGroups: number;
    totalResponses: number;
    avgParticipation: number;
  };
  groups: GrupoAnalitica[];
}
