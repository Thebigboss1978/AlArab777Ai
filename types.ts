export interface Message {
  role: 'user' | 'model' | 'system';
  content: string;
  timestamp: number;
  type?: 'text' | 'code' | 'error' | 'success';
}

export interface FileSystemNode {
  name: string;
  type: 'file' | 'directory';
  content?: string;
  children?: FileSystemNode[];
  updatedAt: string;
}

export interface TerminalLog {
  id: string;
  command: string;
  output: string;
  timestamp: string;
  status: 'success' | 'error' | 'info';
}

export enum AgentStatus {
  IDLE = 'IDLE',
  THINKING = 'THINKING',
  EXECUTING = 'EXECUTING',
  ERROR = 'ERROR',
  LISTENING = 'LISTENING'
}

export type AIProvider = 'online' | 'local';

export interface AgentContextType {
  fileSystem: FileSystemNode[];
  updateFileSystem: (path: string, operation: 'write' | 'append' | 'delete', content?: string) => string;
  readFile: (path: string) => string | null;
  logs: TerminalLog[];
  addLog: (log: Omit<TerminalLog, 'id' | 'timestamp'>) => void;
}