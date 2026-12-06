import { Injectable, signal } from '@angular/core';
import { ChatConversationMessage } from '../../shared/models/chat.model';

@Injectable({ providedIn: 'root' })
export class ChatHistoryService {
  private readonly messageState = signal<ChatConversationMessage[]>([]);
  readonly messages = this.messageState.asReadonly();

  append(message: ChatConversationMessage): void {
    this.messageState.update((messages) => [...messages, message]);
  }

  clear(): void {
    this.messageState.set([]);
  }
}
