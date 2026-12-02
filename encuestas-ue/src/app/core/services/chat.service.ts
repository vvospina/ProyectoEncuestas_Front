import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { environment } from '../../../environment/environment';
import {
  ChatConversationMessage,
  ChatHelpRequest,
  ChatHelpResponse,
  ChatMessage,
  ChatSummaryRequest,
  ChatSummaryResponse,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_CHAT_MESSAGES,
} from '../../shared/models/chat.model';
import { ChatHistoryService } from './chat-history.service';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly history = inject(ChatHistoryService);
  readonly messages = this.history.messages;
  private readonly chatUrl = `${environment.apiUrl}/chat`;

  sendHelp(content: string): Observable<ChatHelpResponse> {
    const message = content.trim();
    if (!message) {
      return throwError(() => new Error('Escribe un mensaje antes de enviarlo.'));
    }
    if (message.length > MAX_CHAT_MESSAGE_LENGTH) {
      return throwError(() => new Error(`El mensaje no puede superar ${MAX_CHAT_MESSAGE_LENGTH} caracteres.`));
    }

    this.history.append({ role: 'user', content: message });
    const request: ChatHelpRequest = {
      messages: this.history.messages().slice(-MAX_CHAT_MESSAGES).map(this.toRequestMessage),
    };

    return this.http.post<ChatHelpResponse>(`${this.chatUrl}/help`, request).pipe(
      tap(({ reply, needsSupport, supportUrl }) => {
        const answer: ChatConversationMessage = { role: 'assistant', content: reply };
        if (needsSupport) {
          answer.needsSupport = true;
          answer.supportUrl = supportUrl;
        }
        this.history.append(answer);
      }),
      catchError((error: unknown) => throwError(() => new Error(this.errorMessage(error)))),
    );
  }

  getSummary(request: ChatSummaryRequest): Observable<ChatSummaryResponse> {
    return this.http.post<ChatSummaryResponse>(`${this.chatUrl}/summary`, request).pipe(
      catchError((error: unknown) => throwError(() => new Error(this.errorMessage(error)))),
    );
  }

  private readonly toRequestMessage = (message: ChatMessage): ChatMessage => ({
    role: message.role,
    content: message.content.slice(0, MAX_CHAT_MESSAGE_LENGTH),
  });

  private errorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'No pudimos comunicarnos con el asistente. Intenta de nuevo.';
    }

    switch (error.status) {
      case 400:
        return 'No pudimos procesar la consulta. Revisa los datos e inténtalo de nuevo.';
      case 401:
        return 'Tu sesión expiró. Inicia sesión nuevamente.';
      case 403:
        return 'No tienes permiso para consultar este resumen.';
      case 429:
        return 'Has hecho muchas consultas, intenta en un momento';
      case 503:
      default:
        return 'El asistente no está disponible por ahora';
    }
  }
}
