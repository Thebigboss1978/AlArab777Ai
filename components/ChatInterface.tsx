import React, { useState, useRef, useEffect } from 'react';
import { Message, AgentStatus } from '../types';
import { Send, Cpu, User, Mic, MicOff, Volume2, Paperclip, X, FileText, Image as ImageIcon, Video } from 'lucide-react';
import { Attachment } from '../services/geminiService';

interface ChatInterfaceProps {
  messages: Message[];
  onSendMessage: (message: string, attachment?: Attachment) => void;
  status: AgentStatus;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, onSendMessage, status }) => {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [attachment, setAttachment] = useState<{file: File, preview: string, type: 'image'|'video'|'file'} | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status]);

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const arabicVoice = voices.find(v => v.lang.includes('ar'));
      if (arabicVoice && /[\u0600-\u06FF]/.test(text)) {
        utterance.voice = arabicVoice;
      }
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'ar-SA';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(prev => prev ? prev + ' ' + transcript : transcript);
        setIsListening(false);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } else {
      alert("Browser does not support Speech Recognition");
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      // Limit size mostly for browser performance in this demo (e.g. 20MB)
      if (file.size > 20 * 1024 * 1024) {
        alert("File too large for browser demo. Please use files under 20MB.");
        return;
      }

      let type: 'image' | 'video' | 'file' = 'file';
      if (file.type.startsWith('image/')) type = 'image';
      else if (file.type.startsWith('video/')) type = 'video';

      const reader = new FileReader();
      reader.onload = (ev) => {
        setAttachment({
          file,
          preview: ev.target?.result as string,
          type
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const clearAttachment = () => {
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !attachment) || status !== AgentStatus.IDLE) return;
    
    let attachData: Attachment | undefined = undefined;
    if (attachment) {
        // extract base64 data only
        const base64Data = attachment.preview.split(',')[1];
        attachData = {
            mimeType: attachment.file.type,
            data: base64Data
        };
    }

    onSendMessage(input, attachData);
    setInput('');
    clearAttachment();
  };

  return (
    <div className="flex flex-col h-full bg-dark-900 rounded-lg overflow-hidden relative shadow-2xl border border-gray-800">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-gold-600 via-yellow-400 to-gold-600 z-10"></div>
      
      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-3 md:gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center flex-shrink-0 border ${
              msg.role === 'user' ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-gold-500/10 border-gold-500/50 text-gold-500'
            }`}>
              {msg.role === 'user' ? <User size={16} /> : <Cpu size={18} />}
            </div>
            
            <div className={`flex flex-col max-w-[85%] md:max-w-[75%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`px-4 py-3 rounded-2xl relative group ${
                msg.role === 'user' ? 'bg-gray-800 text-gray-100 rounded-tr-none' : 'bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-700 text-gray-200 rounded-tl-none shadow-lg'
              }`}>
                {msg.content && (
                    <div className="whitespace-pre-wrap leading-relaxed font-sans text-sm md:text-base">{msg.content}</div>
                )}
                
                {msg.role === 'model' && (
                  <button onClick={() => speak(msg.content)} className="absolute -right-8 top-1 opacity-0 group-hover:opacity-100 text-gray-500 hover:text-gold-500 transition-all">
                    <Volume2 size={16} />
                  </button>
                )}
              </div>
              <span className="text-[10px] text-gray-600 mt-1 px-1">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}
        
        {(status === AgentStatus.THINKING || status === AgentStatus.LISTENING) && (
          <div className="flex gap-4 animate-fade-in">
             <div className="w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center flex-shrink-0 border bg-gold-500/10 border-gold-500/50 text-gold-500 animate-pulse">
                {status === AgentStatus.LISTENING ? <Mic size={16} /> : <Cpu size={16} />}
             </div>
             <div className="flex items-center gap-1 h-10 px-2">
                <span className="text-xs text-gold-500 animate-pulse">
                    {status === AgentStatus.LISTENING ? "Acquiring Audio..." : "Executing Orders..."}
                </span>
             </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-3 md:p-4 bg-gray-900 border-t border-gray-800">
        
        {/* Attachment Preview */}
        {attachment && (
            <div className="mb-2 p-2 bg-gray-800 rounded-lg flex items-center justify-between border border-gray-700 animate-fade-in">
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-10 h-10 rounded bg-gray-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {attachment.type === 'image' ? <img src={attachment.preview} className="w-full h-full object-cover"/> : 
                         attachment.type === 'video' ? <Video size={20} className="text-blue-400"/> : <FileText size={20} className="text-gray-400"/>}
                    </div>
                    <div className="flex flex-col overflow-hidden">
                        <span className="text-xs text-gray-200 truncate max-w-[200px]">{attachment.file.name}</span>
                        <span className="text-[10px] text-gray-500">{(attachment.file.size / 1024).toFixed(1)} KB</span>
                    </div>
                </div>
                <button onClick={clearAttachment} className="p-1 hover:text-red-500 text-gray-400"><X size={16}/></button>
            </div>
        )}

        <form onSubmit={handleSubmit} className="relative flex items-end gap-2">
           <div className="flex flex-col gap-2">
             {/* Mic Button */}
             <button type="button" onClick={toggleListening} className={`w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-xl border transition-all ${isListening ? 'bg-red-500/20 border-red-500 text-red-500 animate-pulse' : 'bg-black/50 border-gray-700 text-gray-400 hover:text-gold-500'}`}>
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
             </button>
             {/* Attach Button */}
             <button type="button" onClick={() => fileInputRef.current?.click()} className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-xl border bg-black/50 border-gray-700 text-gray-400 hover:text-blue-400 hover:border-blue-500/50 transition-all">
                <Paperclip size={18} />
             </button>
             <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="image/*,video/*,.pdf,.txt,.csv,.json" />
           </div>
          
          <div className="relative flex-1">
            <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); } }}
                disabled={status !== AgentStatus.IDLE && status !== AgentStatus.LISTENING}
                placeholder={isListening ? "Listening..." : "Command the agent..."}
                rows={1}
                className="w-full bg-black/50 border border-gray-700 rounded-xl py-3.5 pl-4 pr-12 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-gold-500/50 focus:ring-1 focus:ring-gold-500/20 transition-all font-sans resize-none min-h-[48px] max-h-[120px]"
                style={{ height: 'auto', minHeight: '3rem' }}
            />
            <button
                type="submit"
                disabled={(!input.trim() && !attachment) || status !== AgentStatus.IDLE}
                className="absolute right-2 bottom-2 w-8 h-8 flex items-center justify-center text-gold-500 hover:bg-gold-500/10 rounded-lg transition-colors disabled:opacity-50"
            >
                <Send size={18} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChatInterface;