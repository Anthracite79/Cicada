import { create } from "zustand";

export interface MediaFile {
  id: string;
  path: string;
  name: string;
  type: "image" | "video" | "document";
  url: string;
  thumbnail?: string;
  base64?: string;
  mimeType: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  media?: MediaFile[];
  timestamp: number;
  isGenerating?: boolean;
}

interface ChatState {
  messages: ChatMessage[];
  media: MediaFile[];
  isLoading: boolean;
  addMessage: (message: ChatMessage) => void;
  updateMessage: (id: string, updates: Partial<ChatMessage>) => void;
  addMedia: (files: MediaFile[]) => void;
  removeMedia: (id: string) => void;
  clearMedia: () => void;
  setLoading: (loading: boolean) => void;
  clearChat: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  media: [],
  isLoading: false,

  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),

  updateMessage: (id, updates) =>
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, ...updates } : m,
      ),
    })),

  addMedia: (files) =>
    set((state) => ({ media: [...state.media, ...files] })),

  removeMedia: (id) =>
    set((state) => ({ media: state.media.filter((m) => m.id !== id) })),

  clearMedia: () => set({ media: [] }),

  setLoading: (isLoading) => set({ isLoading }),

  clearChat: () => set({ messages: [], media: [] }),
}));
