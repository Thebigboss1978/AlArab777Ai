import React, { useEffect, useRef } from 'react';
import { TerminalLog } from '../types';
import { Terminal as TerminalIcon, CheckCircle2, AlertCircle, Info } from 'lucide-react';

interface TerminalProps {
  logs: TerminalLog[];
}

const Terminal: React.FC<TerminalProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full bg-dark-900 border border-gray-800 rounded-lg overflow-hidden font-mono text-sm shadow-xl">
      <div className="bg-gray-900 px-4 py-2 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2 text-gold-500">
          <TerminalIcon size={16} />
          <span className="font-bold tracking-wider">SYSTEM_TERMINAL</span>
        </div>
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50"></div>
          <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50"></div>
          <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50"></div>
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 p-4 overflow-y-auto space-y-4 text-gray-300"
      >
        {logs.length === 0 && (
            <div className="opacity-30 text-center mt-10">
                <p>Waiting for command execution...</p>
                <p className="text-xs mt-2">Ready to intercept system calls</p>
            </div>
        )}
        {logs.map((log) => (
          <div key={log.id} className="animate-fade-in group">
            <div className="flex items-center gap-2 mb-1 opacity-70 text-xs">
              <span className="text-gray-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
              {log.status === 'success' && <CheckCircle2 size={12} className="text-green-500" />}
              {log.status === 'error' && <AlertCircle size={12} className="text-red-500" />}
              {log.status === 'info' && <Info size={12} className="text-blue-500" />}
              <span className="uppercase text-gray-400">{log.status}</span>
            </div>
            <div className="pl-2 border-l-2 border-gray-800 group-hover:border-gold-500/50 transition-colors">
              <div className="text-gold-400 font-bold mb-0.5">$ {log.command}</div>
              <pre className="whitespace-pre-wrap break-all text-gray-400 font-mono text-xs leading-relaxed">
                {log.output}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Terminal;