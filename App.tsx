import React, { useState, useEffect } from 'react';
import { Message, TerminalLog, AgentStatus, AIProvider } from './types';
import Terminal from './components/Terminal';
import ChatInterface from './components/ChatInterface';
import { AgentService, Attachment } from './services/geminiService';
import { VirtualFileSystem } from './services/virtualFileSystem';
import { HardDrive, Activity, Shield, Wifi, Globe, Server, Settings2, Download, X, Save } from 'lucide-react';

// Instantiate VFS globally
const vfs = new VirtualFileSystem();

function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'system',
      content: 'System initialized. AlArab Agent is online. Waiting for orders.',
      timestamp: Date.now(),
    }
  ]);
  const [logs, setLogs] = useState<TerminalLog[]>([]);
  const [status, setStatus] = useState<AgentStatus>(AgentStatus.IDLE);
  const [provider, setProvider] = useState<AIProvider>('online');
  const [agentService, setAgentService] = useState<AgentService | null>(null);
  
  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [localEndpoint, setLocalEndpoint] = useState('http://localhost:11434');

  // Initialize Agent Service
  useEffect(() => {
    const svc = new AgentService({
      vfs: vfs,
      provider: 'online',
      localEndpoint: localEndpoint,
      onLog: (log) => {
        const newLog = {
            ...log,
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString()
        };
        setLogs(prev => [...prev, newLog]);
      }
    });
    setAgentService(svc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update Endpoint when settings change
  useEffect(() => {
    if (agentService) {
        agentService.setLocalEndpoint(localEndpoint);
    }
  }, [localEndpoint, agentService]);

  // Update provider when UI toggles
  useEffect(() => {
    if (agentService) {
        agentService.setProvider(provider);
        const logMsg = provider === 'local' 
            ? `Switched to LOCAL AI. Uplink: ${localEndpoint}`
            : 'Switched to ONLINE AI (Gemini Cloud).';
            
        setLogs(prev => [...prev, {
            id: crypto.randomUUID(),
            command: 'SYS_CONFIG',
            output: logMsg,
            status: 'info',
            timestamp: new Date().toISOString()
        }]);
    }
  }, [provider, agentService]);

  const handleSendMessage = async (content: string, attachment?: Attachment) => {
    if (!agentService) return;

    // Add User Message
    const userMsg: Message = { 
        role: 'user', 
        content: content || (attachment ? '[Sent an attachment]' : ''), 
        timestamp: Date.now() 
    };
    setMessages(prev => [...prev, userMsg]);
    setStatus(AgentStatus.THINKING);

    try {
      const responseText = await agentService.sendMessage(content, attachment);
      
      const agentMsg: Message = {
        role: 'model',
        content: responseText,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, agentMsg]);
      setStatus(AgentStatus.IDLE);
    } catch (error) {
      console.error(error);
      const errorMsg: Message = {
        role: 'system',
        content: 'Critical Error: Connection lost or agent malfunction.',
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMsg]);
      setStatus(AgentStatus.ERROR);
    }
  };

  const handleExport = () => {
    const data = vfs.exportState();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'alarab-workspace.json';
    a.click();
    URL.revokeObjectURL(url);
    
    setLogs(prev => [...prev, {
        id: crypto.randomUUID(),
        command: 'EXPORT_DATA',
        output: 'Workspace data downloaded.',
        status: 'success',
        timestamp: new Date().toISOString()
    }]);
  };

  return (
    <div className="min-h-screen bg-black text-gray-200 font-sans selection:bg-gold-500/30">
      {/* Background Texture */}
      <div className="fixed inset-0 bg-[linear-gradient(rgba(18,18,18,0.9),rgba(18,18,18,0.9)),url('https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center pointer-events-none opacity-20 z-0"></div>
      
      <div className="relative z-10 container mx-auto p-2 md:p-4 h-[100dvh] flex flex-col gap-4">
        
        {/* Top Bar */}
        <header className="flex flex-col md:flex-row items-center justify-between bg-dark-900/80 backdrop-blur-md p-3 md:p-4 rounded-xl border border-gray-800 shadow-lg gap-3">
          <div className="flex items-center gap-4 w-full md:w-auto justify-center md:justify-start">
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-gold-500 flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.3)]">
              <Shield className="text-black" size={24} strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-lg md:text-2xl font-bold text-white tracking-tight text-center md:text-left">
                AlArab <span className="text-gold-500">Super Agent</span>
              </h1>
              <p className="text-[10px] md:text-xs text-gray-500 font-mono text-center md:text-left">AUTHORIZED PERSONNEL ONLY • CLASSIFIED</p>
            </div>
          </div>
          
          {/* Controls & Status */}
          <div className="flex items-center gap-3 md:gap-6 text-xs font-mono w-full md:w-auto justify-center md:justify-end">
             
             {/* AI Provider Toggle */}
             <div className="flex bg-gray-900 rounded-lg p-1 border border-gray-700">
                <button 
                    onClick={() => setProvider('online')}
                    className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md transition-all ${provider === 'online' ? 'bg-gold-600 text-black font-bold' : 'text-gray-400 hover:text-white'}`}
                >
                    <Globe size={14} /> <span className="hidden md:inline">ONLINE</span>
                </button>
                <button 
                    onClick={() => setProvider('local')}
                    className={`flex items-center gap-2 px-2 md:px-3 py-1.5 rounded-md transition-all ${provider === 'local' ? 'bg-green-600 text-white font-bold' : 'text-gray-400 hover:text-white'}`}
                >
                    <Server size={14} /> <span className="hidden md:inline">LOCAL</span>
                </button>
             </div>

             <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-800 border border-gray-700">
                <Activity size={14} className={status === AgentStatus.THINKING ? "text-gold-500 animate-spin" : "text-gray-400"} />
                <span className={status === AgentStatus.THINKING ? "text-gold-500" : "text-gray-400"}>
                {status}
                </span>
             </div>
          </div>
        </header>

        {/* Main Grid */}
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 overflow-hidden">
          
          {/* Chat Section */}
          <div className="lg:col-span-7 h-full flex flex-col min-h-0">
            <ChatInterface 
              messages={messages} 
              onSendMessage={handleSendMessage}
              status={status}
            />
          </div>

          {/* Sidebar / Terminal Section (Hidden on very small mobile, mostly visible) */}
          <div className="hidden lg:flex lg:col-span-5 h-full flex-col gap-4 min-h-0">
             <div className="flex-1 min-h-0">
                 <Terminal logs={logs} />
             </div>
             
             {/* Info Box */}
             <div className="bg-dark-900 border border-gray-800 rounded-lg p-4 font-mono text-xs text-gray-400 flex flex-col gap-3">
                <div className="flex justify-between items-start border-b border-gray-800 pb-2">
                    <span className="font-bold text-gray-500">SYSTEM_DIAGNOSTICS</span>
                    <button onClick={() => setIsSettingsOpen(true)} className="text-gray-500 hover:text-gold-500 transition-colors">
                        <Settings2 size={16}/>
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <span className="text-gray-600 block">AI MODEL</span>
                        <span className="text-gold-500">{provider === 'online' ? 'GEMINI-2.5-FLASH' : 'OLLAMA-LOCAL'}</span>
                    </div>
                    <div>
                        <span className="text-gray-600 block">MODE</span>
                        <span className="text-red-500 font-bold">UNRESTRICTED</span>
                    </div>
                </div>
                <button 
                  onClick={handleExport}
                  className="mt-2 w-full flex items-center justify-center gap-2 bg-gray-800 hover:bg-gold-600 hover:text-black text-gray-300 py-2 rounded transition-colors border border-gray-700"
                >
                  <Download size={14} />
                  EXPORT WORKSPACE
                </button>
             </div>
          </div>
        </main>
        
        {/* Settings Modal */}
        {isSettingsOpen && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-dark-900 border border-gold-500/30 rounded-xl w-full max-w-md shadow-2xl animate-fade-in relative">
                    <button 
                        onClick={() => setIsSettingsOpen(false)}
                        className="absolute top-4 right-4 text-gray-500 hover:text-red-500"
                    >
                        <X size={20} />
                    </button>
                    
                    <div className="p-6">
                        <div className="flex items-center gap-3 text-gold-500 mb-6">
                            <Settings2 size={24} />
                            <h2 className="text-xl font-bold font-sans">System Configuration</h2>
                        </div>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-mono text-gray-500 mb-2">LOCAL AI ENDPOINT (OLLAMA)</label>
                                <input 
                                    type="text" 
                                    value={localEndpoint}
                                    onChange={(e) => setLocalEndpoint(e.target.value)}
                                    placeholder="http://localhost:11434"
                                    className="w-full bg-black/50 border border-gray-700 rounded-lg p-3 text-sm text-gray-200 focus:border-gold-500/50 focus:outline-none font-mono"
                                />
                                <p className="text-[10px] text-gray-600 mt-2 leading-relaxed">
                                    If you are using Vercel (HTTPS), you cannot connect to localhost (HTTP) directly due to browser security.
                                </p>
                                <div className="mt-2 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded text-[10px] text-yellow-500/80">
                                    <strong>TIP:</strong> Use <code>ngrok http 11434</code> and paste the HTTPS URL here to bridge the connection.
                                </div>
                            </div>
                        </div>

                        <button 
                            onClick={() => setIsSettingsOpen(false)}
                            className="mt-6 w-full bg-gold-600 hover:bg-gold-500 text-black font-bold py-3 rounded-lg flex items-center justify-center gap-2 transition-colors"
                        >
                            <Save size={18} />
                            SAVE CONFIGURATION
                        </button>
                    </div>
                </div>
            </div>
        )}
      </div>
    </div>
  );
}

export default App;