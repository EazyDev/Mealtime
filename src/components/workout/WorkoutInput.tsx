'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Mic, MicOff, Dumbbell } from 'lucide-react';
import ExerciseSuggestions from './ExerciseSuggestions';

interface WorkoutInputProps {
  value: string;
  onChange: (value: string) => void;
  onParse: () => void;
  isLoading: boolean;
}

// Extend the Window interface for SpeechRecognition
interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

export default function WorkoutInput({ value, onChange, onParse, isLoading }: WorkoutInputProps) {
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [suggestionQuery, setSuggestionQuery] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Check for Web Speech API support
  useEffect(() => {
    const windowWithSpeech = window as unknown as Record<string, unknown>;
    const SpeechRecognition = windowWithSpeech.SpeechRecognition || windowWithSpeech.webkitSpeechRecognition;
    setSpeechSupported(!!SpeechRecognition);
  }, []);

  // Auto-resize textarea
  const autoResize = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      const minHeight = 280;
      textarea.style.height = `${Math.max(textarea.scrollHeight, minHeight)}px`;
    }
  }, []);

  useEffect(() => {
    autoResize();
  }, [value, autoResize]);

  // Extract query for exercise suggestions from current line
  const extractSuggestionQuery = useCallback((text: string, cursorPosition: number) => {
    const textBeforeCursor = text.slice(0, cursorPosition);
    const lines = textBeforeCursor.split('\n');
    const currentLine = lines[lines.length - 1].trim();

    // Only suggest if the line looks like an exercise name (no numbers/weights)
    const hasNumbers = /\d/.test(currentLine);
    if (!hasNumbers && currentLine.length >= 2) {
      setSuggestionQuery(currentLine);
    } else {
      setSuggestionQuery('');
    }
  }, []);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    extractSuggestionQuery(newValue, e.target.selectionStart);
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const target = e.target as HTMLTextAreaElement;
    extractSuggestionQuery(target.value, target.selectionStart);
  };

  const handleSuggestionSelect = (name: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const cursorPosition = textarea.selectionStart;
    const textBeforeCursor = value.slice(0, cursorPosition);
    const lines = textBeforeCursor.split('\n');
    const currentLineIndex = lines.length - 1;

    // Replace the current line with the selected exercise name
    const allLines = value.split('\n');
    allLines[currentLineIndex] = name;
    const newValue = allLines.join('\n');

    onChange(newValue);
    setSuggestionQuery('');

    // Focus back on textarea
    setTimeout(() => {
      if (textarea) {
        const newCursorPos = allLines.slice(0, currentLineIndex + 1).join('\n').length;
        textarea.setSelectionRange(newCursorPos, newCursorPos);
        textarea.focus();
      }
    }, 0);
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const windowWithSpeech = window as unknown as Record<string, unknown>;
    const SpeechRecognitionConstructor = (windowWithSpeech.SpeechRecognition ||
      windowWithSpeech.webkitSpeechRecognition) as (new () => SpeechRecognitionInstance) | undefined;

    if (!SpeechRecognitionConstructor) return;

    const recognition = new SpeechRecognitionConstructor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      // Append the transcript to existing value
      const lastResult = event.results[event.results.length - 1];
      if (lastResult.isFinal) {
        onChange(value + (value ? '\n' : '') + transcript.trim());
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const placeholderText = `back day 4 feb
bend over close grip
15x 24.8kg
20x 31.5kg

lat pulldown
15x 24.8kg
20x 31.5kg`;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Dumbbell className="w-5 h-5 text-[#3b82f6]" />
          <h2 className="text-lg font-semibold text-white">Log Workout</h2>
        </div>
        {speechSupported && (
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={cn(
              'flex items-center justify-center w-11 h-11 rounded-lg transition-colors',
              isListening
                ? 'bg-red-500/20 text-red-400 border border-red-500/50'
                : 'bg-[#27272a] text-[#a1a1aa] border border-[#3f3f46] hover:text-white hover:border-[#52525b]'
            )}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
        )}
      </div>

      {/* Voice listening indicator */}
      {isListening && (
        <div className="flex items-center gap-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded-lg">
          <span className="w-2 h-2 bg-red-500 rounded-full pulse-dot" />
          <span className="text-sm text-red-400">Listening... speak your workout</span>
        </div>
      )}

      {/* Textarea with suggestions */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleTextChange}
          onKeyUp={handleKeyUp}
          placeholder={placeholderText}
          className={cn(
            'w-full min-h-[280px] p-4 rounded-lg resize-none',
            'bg-[#27272a] border border-[#3f3f46] text-white',
            'placeholder:text-[#52525b] placeholder:whitespace-pre-line',
            'focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent',
            'text-base leading-relaxed',
            'font-mono'
          )}
          spellCheck={false}
        />
        <ExerciseSuggestions
          query={suggestionQuery}
          onSelect={handleSuggestionSelect}
        />
      </div>

      {/* Parse Button */}
      <button
        type="button"
        onClick={onParse}
        disabled={isLoading || !value.trim()}
        className={cn(
          'w-full py-3 px-6 rounded-lg font-semibold text-base',
          'min-h-[44px] transition-all',
          'flex items-center justify-center gap-2',
          isLoading || !value.trim()
            ? 'bg-[#27272a] text-[#52525b] cursor-not-allowed'
            : 'bg-[#3b82f6] text-white hover:bg-[#2563eb] active:scale-[0.98]'
        )}
      >
        {isLoading ? (
          <>
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Parsing...
          </>
        ) : (
          'Parse Workout'
        )}
      </button>
    </div>
  );
}
