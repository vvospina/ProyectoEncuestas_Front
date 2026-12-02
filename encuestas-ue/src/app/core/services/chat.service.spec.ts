import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environment/environment';
import {
  ChatHelpResponse,
  ChatSummaryRequest,
  ChatSummaryResponse,
} from '../../shared/models/chat.model';
import { ChatHistoryService } from './chat-history.service';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  let service: ChatService;
  let history: ChatHistoryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ChatService);
    history = TestBed.inject(ChatHistoryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends only the latest five messages and appends the reply to in-memory history', async () => {
    history.append({ role: 'user', content: 'Anterior 1' });
    history.append({ role: 'assistant', content: 'Anterior 2' });
    history.append({ role: 'user', content: 'Anterior 3' });
    history.append({ role: 'assistant', content: 'Anterior 4' });
    history.append({ role: 'user', content: 'Anterior 5' });
    history.append({ role: 'assistant', content: 'Anterior 6' });

    const response: ChatHelpResponse = { reply: 'Respuesta', needsSupport: false };
    const result = firstValueFrom(service.sendHelp('  Consulta actual  '));
    const request = http.expectOne(`${environment.apiUrl}/chat/help`);

    expect(request.request.method).toBe('POST');
    expect(request.request.body.messages).toEqual([
      { role: 'user', content: 'Anterior 3' },
      { role: 'assistant', content: 'Anterior 4' },
      { role: 'user', content: 'Anterior 5' },
      { role: 'assistant', content: 'Anterior 6' },
      { role: 'user', content: 'Consulta actual' },
    ]);

    request.flush(response);
    await expect(result).resolves.toEqual(response);
    expect(history.messages().at(-1)).toEqual({ role: 'assistant', content: 'Respuesta' });
  });

  it('rejects messages longer than the backend limit without sending a request', async () => {
    await expect(firstValueFrom(service.sendHelp('x'.repeat(401)))).rejects.toThrow(
      'El mensaje no puede superar 400 caracteres.',
    );
    http.expectNone(`${environment.apiUrl}/chat/help`);
    expect(history.messages()).toEqual([]);
  });

  it('limits older assistant replies to the backend message length when building context', async () => {
    history.append({ role: 'assistant', content: 'x'.repeat(450) });
    const result = firstValueFrom(service.sendHelp('Consulta'));
    const request = http.expectOne(`${environment.apiUrl}/chat/help`);

    expect(request.request.body.messages[0].content).toHaveLength(400);
    request.flush({ reply: 'Respuesta', needsSupport: false });
    await result;
  });

  it('maps rate-limit and service-unavailable errors to friendly Spanish messages', async () => {
    const rateLimited = firstValueFrom(service.sendHelp('Consulta')).catch((error: Error) => error.message);
    http.expectOne(`${environment.apiUrl}/chat/help`).flush({}, { status: 429, statusText: 'Too Many Requests' });
    await expect(rateLimited).resolves.toBe('Has hecho muchas consultas, intenta en un momento');

    const unavailable = firstValueFrom(service.sendHelp('Otra consulta')).catch((error: Error) => error.message);
    http.expectOne(`${environment.apiUrl}/chat/help`).flush({}, { status: 503, statusText: 'Service Unavailable' });
    await expect(unavailable).resolves.toBe('El asistente no está disponible por ahora');
  });

  it('posts the requested period and returns backend summary data unchanged', async () => {
    const body: ChatSummaryRequest = { from: '2026-03-01', to: '2026-03-10', focus: 'Participación' };
    const response: ChatSummaryResponse = {
      period: { from: body.from, to: body.to! },
      hasData: true,
      summary: 'Resumen narrativo',
      surveys: [{
        surveyId: 7,
        title: 'Encuesta',
        totalSubmissions: 12,
        participation: 60,
        averageScore: 4.25,
      }],
    };

    const result = firstValueFrom(service.getSummary(body));
    const request = http.expectOne(`${environment.apiUrl}/chat/summary`);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush(response);
    await expect(result).resolves.toEqual(response);
  });

  it('clears the in-memory history without persisting it', () => {
    history.append({ role: 'user', content: 'Temporal' });
    history.clear();

    expect(service.messages()).toEqual([]);
  });
});
