// Filename: client/src/hooks/useSpeechRecognition.js

import { useState, useEffect, useRef, useCallback } from 'react';

const useSpeechRecognition = () => {
    const [text, setTextState] = useState('');
    const [isListening, setIsListening] = useState(false);

    const recognitionRef = useRef(null);
    const shouldListenRef = useRef(false);
    const finalTranscriptRef = useRef('');

    // Keep finalTranscriptRef in sync when caller manually edits or clears text
    const setText = useCallback((value) => {
        setTextState((prev) => {
            const nextValue = typeof value === 'function' ? value(prev) : value;
            if (!shouldListenRef.current || nextValue === '') {
                finalTranscriptRef.current = nextValue;
            }
            return nextValue;
        });
    }, []);

    useEffect(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.error("Web Speech API is not supported by this browser.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN';
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
            if (!shouldListenRef.current) return;

            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const segment = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    const trimmed = segment.trim();
                    if (trimmed) {
                        finalTranscriptRef.current = finalTranscriptRef.current
                            ? `${finalTranscriptRef.current.trim()} ${trimmed}`
                            : trimmed;
                    }
                } else {
                    interimTranscript += segment;
                }
            }

            const combined = interimTranscript.trim()
                ? (finalTranscriptRef.current
                    ? `${finalTranscriptRef.current.trim()} ${interimTranscript.trim()}`
                    : interimTranscript.trim())
                : finalTranscriptRef.current;

            setTextState(combined);
        };

        recognition.onerror = (event) => {
            // 'no-speech' and 'aborted' happen normally during pauses or manual stop
            if (event.error === 'no-speech' || event.error === 'aborted') return;
            console.error("Speech recognition error:", event.error);
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                shouldListenRef.current = false;
                setIsListening(false);
            }
        };

        recognition.onend = () => {
            // Chrome stops recognition after short pauses; auto-restart if user didn't stop it
            if (shouldListenRef.current) {
                try {
                    recognition.start();
                } catch {
                    // Ignore InvalidStateError if already starting
                }
            } else {
                setIsListening(false);
            }
        };

        recognitionRef.current = recognition;

        return () => {
            shouldListenRef.current = false;
            try {
                recognition.stop();
            } catch {
                // Ignore cleanup errors
            }
        };
    }, []);

    const startListening = useCallback(() => {
        if (!recognitionRef.current || shouldListenRef.current) return;
        // Preserve any existing text in the box instead of wiping it
        finalTranscriptRef.current = text.trim();
        shouldListenRef.current = true;
        setIsListening(true);
        try {
            recognitionRef.current.start();
        } catch {
            // Ignore if already started
        }
    }, [text]);

    const stopListening = useCallback(() => {
        shouldListenRef.current = false;
        setIsListening(false);
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // Ignore stop errors
            }
        }
    }, []);

    const SpeechRecognitionSupported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);

    return {
        text,
        setText,
        isListening,
        startListening,
        stopListening,
        hasRecognitionSupport: SpeechRecognitionSupported,
    };
};

export default useSpeechRecognition;
