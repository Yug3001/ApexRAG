
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChatMessage, DocumentChunk, ChatSession } from '../types';
import { vectorStore } from '../services/vectorStore';
import { geminiService } from '../services/gemini';

interface ChatAreaProps {
  indexReady: boolean;
  activeSession: ChatSession | undefined;
  onMessagesUpdate: (messages: ChatMessage[]) => void;
  onNewChat: () => void;
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

const ChatArea: React.FC<ChatAreaProps> = ({ 
  indexReady, 
  activeSession, 
  onMessagesUpdate, 
  onNewChat, 
  isSidebarOpen, 
  toggleSidebar,
  theme,
  toggleTheme
}) => {
  const [inputValue, setInputValue] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [strictMode, setStrictMode] = useState(true);
  const [lastRetrieved, setLastRetrieved] = useState<DocumentChunk[]>([]);
  const [showRetrieved, setShowRetrieved] = useState(false);

  // Speech States
  const [isAutoRead, setIsAutoRead] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [showSpeechSettings, setShowSpeechSettings] = useState(false);
  const [currentlySpeakingId, setCurrentlySpeakingId] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const speechSettingsRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => { scrollToBottom(); }, [activeSession?.messages, isLoading]);

  // Click outside to close speech settings
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (speechSettingsRef.current && !speechSettingsRef.current.contains(event.target as Node)) {
        setShowSpeechSettings(false);
      }
    };
    if (showSpeechSettings) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showSpeechSettings]);

  // Load Voices
  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
      if (availableVoices.length > 0 && !selectedVoiceName) {
        // Default to a natural sounding English voice if possible
        const preferred = availableVoices.find(v => v.lang.includes('en-US') && v.name.includes('Google')) || availableVoices[0];
        setSelectedVoiceName(preferred.name);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, [selectedVoiceName]);

  const is