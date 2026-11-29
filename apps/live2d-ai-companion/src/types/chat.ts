export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: number;
  isFallback?: boolean;
}

export type OllamaConnectionStatus = "checking" | "connected" | "offline";

export interface OllamaApiMessage {
  role: ChatRole;
  content: string;
}

export interface OllamaChatRequest {
  model: string;
  messages: OllamaApiMessage[];
  stream: boolean;
  options?: {
    temperature?: number;
    num_predict?: number;
  };
}

export interface OllamaStreamChunk {
  model?: string;
  created_at?: string;
  message?: {
    role?: ChatRole;
    content?: string;
  };
  done?: boolean;
  error?: string;
}

export interface ChatSendCallbacks {
  onToken?: (token: string, accumulated: string) => void;
  signal?: AbortSignal;
}

export interface ChatSendResult {
  content: string;
  isFallback: boolean;
  errorReason?: string;
}
