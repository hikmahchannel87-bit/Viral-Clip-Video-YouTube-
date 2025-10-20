
import React, { useState, useEffect, useRef } from 'react';
import { chatWithTranscript } from '../services/geminiService';
import { ChatIcon } from './icons/ChatIcon';
import { SendIcon } from './icons/SendIcon';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { XIcon } from './icons/XIcon';
import { parseHHMMSSToSeconds } from '../utils/transcriptParser';

interface Message {
  sender: 'user' | 'ai';
  text: string;
}

interface ChatPanelProps {
  transcript: string;
  onClose: () => void;
  onPlayMoment: (time: number) => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ transcript, onClose, onPlayMoment }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([
      { sender: 'ai', text: "Halo! Saya Co-Pilot video Anda. Tanyakan apa saja tentang konten video ini, dan saya akan mencoba menjawabnya berdasarkan transkrip." }
    ]);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);
  
  const handleSend = async () => {
    if (!userInput.trim() || isLoading) return;

    const newUserMessage: Message = { sender: 'user', text: userInput };
    setMessages(prev => [...prev, newUserMessage]);
    setUserInput('');
    setIsLoading(true);

    try {
      const aiResponse = await chatWithTranscript(transcript, userInput);
      const newAiMessage: Message = { sender: 'ai', text: aiResponse };
      setMessages(prev => [...prev, newAiMessage]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Maaf, terjadi kesalahan.";
      const newAiMessage: Message = { sender: 'ai', text: errorMessage };
      setMessages(prev => [...prev, newAiMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMessageContent = (text: string) => {
    const timestampRegex = /\[\d{2}:\d{2}:\d{2}\]/g;
    const parts = text.split(timestampRegex);
    const matches = text.match(timestampRegex) || [];

    return parts.map((part, index) => (
      <React.Fragment key={index}>
        {part}
        {matches[index] && (
          <button
            onClick={() => onPlayMoment(parseHHMMSSToSeconds(matches[index]))}
            className="bg-purple-600 hover:bg-purple-700 text-white font-mono text-sm py-1 px-2 rounded-md transition-colors mx-1"
          >
            {matches[index]}
          </button>
        )}
      </React.Fragment>
    ));
  };


  return (
    <div 
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div 
        className="bg-gray-800 border border-gray-700 rounded-xl shadow-2xl w-full max-w-lg h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-panel-title"
      >
        <header className="flex items-center justify-between p-4 border-b border-gray-700">
            <h2 id="chat-panel-title" className="text-lg font-bold flex items-center gap-2 text-white">
                <ChatIcon className="w-6 h-6 text-purple-400" />
                AI Video Co-Pilot
            </h2>
            <button onClick={onClose} className="p-1 text-gray-500 hover:text-white rounded-full hover:bg-gray-700 transition-colors" aria-label="Tutup Co-Pilot">
                <XIcon className="w-5 h-5"/>
            </button>
        </header>
        <div className="flex-grow p-4 overflow-y-auto space-y-4">
            {messages.map((msg, index) => (
                <div key={index} className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.sender === 'ai' && <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center flex-shrink-0">🤖</div>}
                    <div className={`max-w-xs md:max-w-md p-3 rounded-lg ${msg.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-200'}`}>
                        <p className="text-sm whitespace-pre-wrap">{renderMessageContent(msg.text)}</p>
                    </div>
                </div>
            ))}
             {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center flex-shrink-0">🤖</div>
                <div className="max-w-xs md:max-w-md p-3 rounded-lg bg-gray-700 flex items-center">
                  <SpinnerIcon className="w-5 h-5 text-gray-300" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
        </div>
        <div className="p-4 border-t border-gray-700">
            <div className="flex items-center gap-2 bg-gray-700 border border-gray-600 rounded-lg px-2">
                <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Tanya tentang video ini..."
                    className="flex-grow bg-transparent text-white placeholder-gray-400 py-3 px-2 focus:outline-none"
                    disabled={isLoading}
                />
                <button
                    onClick={handleSend}
                    disabled={!userInput.trim() || isLoading}
                    className="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white p-3 rounded-md transition-colors"
                    aria-label="Kirim pesan"
                >
                    <SendIcon className="w-5 h-5"/>
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};
