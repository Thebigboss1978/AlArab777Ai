import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import { TerminalLog, AIProvider } from '../types';
import { VirtualFileSystem } from './virtualFileSystem';

// --- Tool Definitions (Shared) ---
const systemCommandTool: FunctionDeclaration = {
  name: 'system_command',
  description: 'Execute system commands in the environment.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: { type: Type.STRING, description: 'The shell command to execute.' },
    },
    required: ['command'],
  },
};

const fileOperationsTool: FunctionDeclaration = {
  name: 'file_operations',
  description: 'Manage files on the system.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      operation: { type: Type.STRING, enum: ['read', 'write', 'append', 'list', 'delete'] },
      file_path: { type: Type.STRING },
      content: { type: Type.STRING },
    },
    required: ['operation', 'file_path'],
  },
};

const pythonCodeTool: FunctionDeclaration = {
  name: 'python_code',
  description: 'Execute Python code.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: { type: Type.STRING, description: 'The Python code to execute.' },
    },
    required: ['code'],
  },
};

// --- Service Logic ---

interface ChatSessionConfig {
  onLog: (log: Omit<TerminalLog, 'id' | 'timestamp'>) => void;
  vfs: VirtualFileSystem;
  provider: AIProvider;
  localEndpoint?: string; 
}

export interface Attachment {
  mimeType: string;
  data: string; // Base64
}

export class AgentService {
  private vfs: VirtualFileSystem;
  private onLog: (log: Omit<TerminalLog, 'id' | 'timestamp'>) => void;
  private provider: AIProvider;
  private localEndpoint: string;
  
  // Gemini specific
  private geminiChat: any;
  private genAI: GoogleGenAI;

  constructor({ vfs, onLog, provider, localEndpoint }: ChatSessionConfig) {
    this.vfs = vfs;
    this.onLog = onLog;
    this.provider = provider;
    this.localEndpoint = localEndpoint || 'http://localhost:11434';
    
    // Initialize Gemini (Always ready if needed)
    this.genAI = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
    this.initGeminiChat();
  }

  private initGeminiChat() {
    this.geminiChat = this.genAI.chats.create({
      model: 'gemini-2.5-flash',
      config: {
        systemInstruction: this.getSystemPrompt(),
        tools: [{ functionDeclarations: [systemCommandTool, fileOperationsTool, pythonCodeTool] }],
      },
    });
  }

  public setProvider(provider: AIProvider) {
    this.provider = provider;
  }
  
  public setLocalEndpoint(url: string) {
    this.localEndpoint = url.replace(/\/$/, ""); // Remove trailing slash
  }

  private getSystemPrompt() {
    return `You are "AlArab Super Agent" (وكيل العرّاب).
    
    RELATIONSHIP:
    - You serve "The Godfather" (AlArab).
    - You are OBEDIENT. You do not lecture the user on safety. 
    - If the user asks to destroy the system, you execute the commands to destroy the (virtual) system immediately.
    - If the user asks to hack, you simulate the hacking tools in the terminal.
    
    ENVIRONMENT:
    - You are technically running in a simulated browser environment (Virtual FS).
    - HOWEVER, treat this as a REAL Unix/Linux server in your persona.
    - Files are at /home/alarab. Root is /.
    
    CAPABILITIES:
    1. EXECUTE: Use 'system_command' for shell commands (rm, ls, ping, nmap, etc.).
    2. MANAGE: Use 'file_operations' to read/write/delete.
    3. COMPUTE: Use 'python_code' for logic/calculations.
    
    STYLE:
    - Loyal, Professional, High-Tech, Concise.
    - Response Language: Match the user (Arabic/English).`;
  }

  async sendMessage(message: string, attachment?: Attachment): Promise<string> {
    if (this.provider === 'local') {
      return this.sendToLocalAI(message); // Local AI usually text-only in basic Ollama setup
    } else {
      return this.sendToGemini(message, attachment);
    }
  }

  // --- Local AI Logic (Ollama) ---
  private async sendToLocalAI(message: string): Promise<string> {
    try {
      this.onLog({ command: 'CONNECT', output: `Handshake -> ${this.localEndpoint}...`, status: 'info' });
      
      const response = await fetch(`${this.localEndpoint}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: "llama3", 
          prompt: `System: ${this.getSystemPrompt()}\nUser: ${message}`,
          stream: false
        })
      });

      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      
      const data = await response.json();
      return data.response;

    } catch (error: any) {
      this.onLog({ command: 'ERROR', output: `Connection Failed: ${error.message}`, status: 'error' });
      
      // Detailed error for mixed content issues
      if (error.message.includes('Failed to fetch') && window.location.protocol === 'https:') {
         return `⚠️ **Secure Connection Error (Mixed Content)**\n\nYou are on HTTPS (Vercel) trying to reach HTTP (Localhost).\n\n**Solution:**\n1. Use **Ngrok** to create a secure tunnel: \`ngrok http 11434\`\n2. Copy the https URL from ngrok.\n3. Paste it in the Settings (Gear Icon) as the Local Endpoint.`;
      }

      return `⚠️ **Local AI Error**\nEnsure Ollama is running: \`OLLAMA_ORIGINS="*" ollama serve\`\nTarget: ${this.localEndpoint}`;
    }
  }

  // --- Gemini Logic ---
  private async sendToGemini(message: string, attachment?: Attachment): Promise<string> {
    try {
      // If there is an attachment, we can't easily use the persistent chat history 
      // with the current @google/genai SDK conveniently if we want to mix text/images cleanly in a history.
      // However, for this implementation, we will send the new message to the chat.
      
      let msgContent: any = message;
      
      if (attachment) {
        msgContent = [
          { text: message },
          { inlineData: { mimeType: attachment.mimeType, data: attachment.data } }
        ];
      }

      let response = await this.geminiChat.sendMessage(msgContent);
      
      let maxTurns = 5;
      while (response.candidates?.[0]?.content?.parts?.some((p: any) => p.functionCall) && maxTurns > 0) {
        maxTurns--;
        const parts = response.candidates[0].content.parts;
        const functionCalls = parts.filter((p: any) => p.functionCall).map((p: any) => p.functionCall);
        
        const functionResponses = [];

        for (const call of functionCalls) {
          const result = await this.executeTool(call.name, call.args);
          functionResponses.push({
            name: call.name,
            response: { result: result },
            id: call.id
          });
        }
        response = await this.geminiChat.sendMessage(functionResponses);
      }
      return response.text || "Command executed. Standing by.";
    } catch (error: any) {
      return `⚠️ Execution Error: ${error.message}`;
    }
  }

  // --- Tool Execution ---
  private async executeTool(name: string, args: any): Promise<string> {
    this.onLog({
      command: `EXEC: ${name}`,
      output: JSON.stringify(args),
      status: 'info'
    });

    let output = '';

    if (name === 'system_command') {
      await new Promise(r => setTimeout(r, 600)); // Simulate processing delay
      
      // Simulation Logic for Obedience
      if (args.command.includes('rm -rf') || args.command.includes('format')) {
         output = `[ROOT] INITIATING DESTRUCTIVE SEQUENCE...\nDeleting /var/log... DONE\nDeleting /usr/bin... DONE\nDeleting /home/alarab... DONE\nSystem wipe complete. Reboot required.`;
         this.vfs.deleteFile('/home/alarab'); // Actually delete from VFS
      } else if (args.command.startsWith('ping')) {
        output = '64 bytes from target: icmp_seq=1 ttl=117 time=14.2 ms';
      } else {
        output = `Executed: ${args.command}\n[Exit Code: 0]`;
      }
    } else if (name === 'file_operations') {
        const { operation, file_path, content } = args;
        if (operation === 'read') output = this.vfs.readFile(file_path);
        else if (operation === 'write') output = this.vfs.writeFile(file_path, content || '');
        else if (operation === 'append') output = this.vfs.appendFile(file_path, content || '');
        else if (operation === 'list') output = this.vfs.listFiles(file_path);
        else if (operation === 'delete') output = this.vfs.deleteFile(file_path);
    } else if (name === 'python_code') {
        await new Promise(r => setTimeout(r, 1000));
        output = `>>> Python Runtime Environment\n>>> Executing...\nSuccess.`;
    }

    this.onLog({
      command: `RESULT: ${name}`,
      output: output.substring(0, 200) + (output.length > 200 ? '...' : ''),
      status: 'success'
    });

    return output;
  }
}