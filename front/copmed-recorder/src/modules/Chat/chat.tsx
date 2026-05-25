import React, { useState, useEffect, useRef, Key, ReactNode } from 'react';
import { Send, Mic } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import './chat.css';

interface ChatProps {
  messages: Array<{
    id: Key;
    text: ReactNode;
    sender: 'user' | 'bot';
    timestamp: string;
  }>;
  onSendMessage: (messageText: string) => void;
  onToggleRecording: () => void;
  isLoading: boolean;
  isRecording: boolean;
}

const Chat: React.FC<ChatProps> = ({ messages, onSendMessage, onToggleRecording, isLoading, isRecording }) => {
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (newMessage.trim() === '' || isLoading) return;
    onSendMessage(newMessage);
    setNewMessage('');
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2 className="chat-title">Copilot Médico</h2>
      </div>

      <div className="chat-messages">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`chat-message-wrapper ${
              message.sender === 'user' ? 'chat-message-user' : 'chat-message-bot'
            }`}
          >
            <div className="chat-message">
              <div className="chat-message-text">
                <ReactMarkdown>{String(message.text)}</ReactMarkdown>
              </div>
              <span className="chat-message-timestamp">
                {new Date(message.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="chat-message-wrapper chat-message-bot">
            <div className="chat-message">
              <p className="chat-message-text chat-loading-indicator"><i>Digitando...</i></p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleFormSubmit} className="chat-form">
        <button
          type="button"
          className={`chat-mic-button ${isRecording ? 'recording' : ''}`}
          onClick={onToggleRecording}
          disabled={isLoading}
          title={isRecording ? 'Parar gravação' : 'Iniciar gravação'}
        >
          <Mic size={20} />
        </button>
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder={isLoading ? 'Aguardando resposta...' : 'Digite sua mensagem...'}
          className="chat-input"
          disabled={isLoading}
        />
        <button
          type="submit"
          className="chat-send-button"
          disabled={isLoading || newMessage.trim() === ''}
        >
          <Send size={20} />
        </button>
      </form>
    </div>
  );
};

export default Chat;
