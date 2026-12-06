import { AfterViewChecked, Component, ElementRef, signal, ViewChild, inject } from '@angular/core';
import { MAX_CHAT_MESSAGE_LENGTH } from '../models/chat.model';
import { ChatService } from '../../core/services/chat.service';

@Component({
  selector: 'app-chat-widget',
  standalone: true,
  templateUrl: './chat-widget.html',
  styleUrl: './chat-widget.scss',
})
export class ChatWidget implements AfterViewChecked {
  private readonly chatService = inject(ChatService);
  readonly messages = this.chatService.messages;
  readonly maxMessageLength = MAX_CHAT_MESSAGE_LENGTH;

  @ViewChild('launcher') private launcher?: ElementRef<HTMLButtonElement>;
  @ViewChild('messageInput') private messageInput?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLOListElement>;

  readonly isOpen = signal(false);
  readonly draft = signal('');
  readonly sending = signal(false);
  readonly errorMessage = signal<string | null>(null);

  private previousMessageCount = 0;
  private wasOpen = false;

  ngAfterViewChecked(): void {
    const open = this.isOpen();
    const messageCount = this.messages().length;

    if (open && !this.wasOpen) {
      this.messageInput?.nativeElement.focus();
    }
    if (open && messageCount !== this.previousMessageCount && this.messagesContainer) {
      const container = this.messagesContainer.nativeElement;
      container.scrollTop = container.scrollHeight;
    }

    this.wasOpen = open;
    this.previousMessageCount = messageCount;
  }

  openChat(): void {
    this.errorMessage.set(null);
    this.isOpen.set(true);
  }

  closeChat(): void {
    this.isOpen.set(false);
    this.launcher?.nativeElement.focus();
  }

  puedeEnviar(): boolean {
    return !this.sending()
      && this.draft().trim().length > 0
      && this.draft().length <= this.maxMessageLength;
  }

  updateDraft(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.draft.set(event.target.value);
    }
  }

  sendMessage(event?: Event): void {
    event?.preventDefault();
    const content = this.draft().trim();
    if (!this.puedeEnviar()) return;

    this.errorMessage.set(null);
    this.sending.set(true);
    this.chatService.sendHelp(content).subscribe({
      next: () => {
        this.draft.set('');
        this.sending.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(
          error instanceof Error ? error.message : 'No pudimos enviar tu consulta. Intenta de nuevo.',
        );
        this.sending.set(false);
      },
    });
  }
}
