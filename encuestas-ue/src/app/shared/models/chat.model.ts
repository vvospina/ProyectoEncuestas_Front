export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatConversationMessage extends ChatMessage {
  needsSupport?: boolean;
  supportUrl?: string;
}

export interface ChatHelpRequest {
  messages: ChatMessage[];
}

export interface ChatHelpResponse {
  reply: string;
  needsSupport: boolean;
  supportUrl?: string;
}

export interface ChatSummaryRequest {
  from: string;
  to?: string;
  focus?: string;
}

export interface ChatSummarySurvey {
  surveyId: number;
  title: string;
  totalSubmissions: number;
  participation: number;
  averageScore: number;
}

export interface ChatSummaryResponse {
  period: {
    from: string;
    to: string;
  };
  hasData: boolean;
  summary: string | null;
  surveys: ChatSummarySurvey[];
}

export const MAX_CHAT_MESSAGES = 5;
export const MAX_CHAT_MESSAGE_LENGTH = 400;
export const MAX_CHAT_FOCUS_LENGTH = 300;
