import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ChatConversationMessage } from '../models/chat.model';
import { ChatService } from '../../core/services/chat.service';
import { ChatWidget } from './chat-widget';

describe('ChatWidget', () => {
  let fixture: ComponentFixture<ChatWidget>;
  const messages = signal<ChatConversationMessage[]>([]);
  const chatService = {
    messages: messages.asReadonly(),
    sendHelp: vi.fn((content: string) => {
      messages.update((history) => [
        ...history,
        { role: 'user', content },
        {
          role: 'assistant',
          content: 'Consulta la guía de soporte.',
          needsSupport: true,
          supportUrl: 'https://example.test/soporte',
        },
      ]);
      return of({
        reply: 'Consulta la guía de soporte.',
        needsSupport: true,
        supportUrl: 'https://example.test/soporte',
      });
    }),
  };

  beforeEach(async () => {
    messages.set([]);
    chatService.sendHelp.mockClear();
    await TestBed.configureTestingModule({
      imports: [ChatWidget],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatWidget);
    fixture.detectChanges();
  });

  it('opens the chat and closes it with Escape, returning focus to the launcher', () => {
    const launcher = fixture.nativeElement.querySelector('.chat-launcher') as HTMLButtonElement;
    launcher.click();
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('#chat-panel') as HTMLElement;
    expect(panel.hidden).toBe(false);

    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(launcher);
  });

  it('sends a message and renders support as a safe external link', () => {
    fixture.componentInstance.draft.set('Necesito ayuda');
    fixture.detectChanges();
    const sendButton = fixture.nativeElement.querySelector('.chat-send') as HTMLButtonElement;
    sendButton.click();
    fixture.detectChanges();

    expect(chatService.sendHelp).toHaveBeenCalledWith('Necesito ayuda');
    const supportLink = fixture.nativeElement.querySelector('.chat-support-link') as HTMLAnchorElement;
    expect(supportLink.textContent).toContain('Contactar a soporte por WhatsApp');
    expect(supportLink.target).toBe('_blank');
    expect(supportLink.rel).toBe('noopener noreferrer');
    expect(supportLink.getAttribute('href')).toBe('https://example.test/soporte');
  });

  it('disables sending when the message is empty or over the character limit', () => {
    const sendButton = fixture.nativeElement.querySelector('.chat-send') as HTMLButtonElement;
    expect(sendButton.disabled).toBe(true);

    fixture.componentInstance.draft.set('x'.repeat(401));
    fixture.detectChanges();

    expect(fixture.componentInstance.puedeEnviar()).toBe(false);
    expect(sendButton.disabled).toBe(true);
  });
});
