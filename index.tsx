
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from '@google/genai';

// --- Constants & Types ---
const INTENSITY_STEPS = 100;
const GLITCH_CHANCE = 0.05;

interface Message {
  role: 'user' | 'model';
  text: string;
}

// --- Components ---

const GlitchText = ({ text, intensity }: { text: string; intensity: number }) => {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (intensity < 20) return;
    const interval = setInterval(() => {
      if (Math.random() < (intensity / 100)) {
        setOffset({
          x: (Math.random() - 0.5) * (intensity / 5),
          y: (Math.random() - 0.5) * (intensity / 5),
        });
      } else {
        setOffset({ x: 0, y: 0 });
      }
    }, 100);
    return () => clearInterval(interval);
  }, [intensity]);

  return (
    <span
      style={{
        display: 'inline-block',
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        textShadow: intensity > 50 ? `${intensity/10}px 0 rgba(255,0,0,0.5), -${intensity/10}px 0 rgba(0,255,255,0.5)` : 'none',
        transition: 'transform 0.05s linear',
      }}
    >
      {text}
    </span>
  );
};

const BadTripApp = () => {
  const [intensity, setIntensity] = useState(10);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [egoDeath, setEgoDeath] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  
  const containerRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  // Initialize AI
  const ai = useMemo(() => new GoogleGenAI({ apiKey: process.env.API_KEY }), []);

  // Handle Mouse Movement for visuals and audio
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
      if (oscillatorRef.current) {
        const freq = 40 + (e.clientX / window.innerWidth) * 100 + (intensity * 2);
        oscillatorRef.current.frequency.setTargetAtTime(freq, audioCtxRef.current!.currentTime, 0.1);
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [intensity]);

  // Audio initialization
  const initAudio = () => {
    if (audioCtxRef.current) return;
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, ctx.currentTime);
    
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    
    audioCtxRef.current = ctx;
    oscillatorRef.current = osc;
  };

  const sendMessage = async () => {
    if (!input.trim() || isTyping) return;
    initAudio();

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsTyping(true);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [...messages, { role: 'user', text: userMsg }].map(m => ({
          parts: [{ text: m.text }],
          role: m.role === 'user' ? 'user' : 'model'
        })),
        config: {
          systemInstruction: `You are "Timofey". You are currently experiencing a severe, existential bad trip. 
          Your speech is fragmented, surreal, and paranoid. 
          You repeat certain words like "walls", "cuckold", "melting", "digital", "prison". 
          You talk about how the screen is the only reality left. 
          Keep responses relatively short and unsettling. 
          Use erratic capitalization. 
          Respond in Russian as requested by the user's initial prompt context, but make it glitchy.`,
          temperature: 1.2,
          topP: 0.95,
        }
      });

      const text = response.text || "...тишина...";
      setMessages(prev => [...prev, { role: 'model', text }]);
      
      // Every time he speaks, intensity might go up
      setIntensity(prev => Math.min(100, prev + 5));
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'model', text: "СИСТЕМНАЯ ОШИБКА. РЕАЛЬНОСТЬ РАСПАДАЕТСЯ." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const triggerPanic = () => {
    setEgoDeath(true);
    initAudio();
    if (oscillatorRef.current) {
        oscillatorRef.current.frequency.exponentialRampToValueAtTime(1, audioCtxRef.current!.currentTime + 2);
    }
    setTimeout(() => {
      setEgoDeath(false);
      setIntensity(Math.random() * 100);
      if (oscillatorRef.current) {
        oscillatorRef.current.frequency.exponentialRampToValueAtTime(60, audioCtxRef.current!.currentTime + 0.5);
      }
    }, 2000);
  };

  // Visual filters calculation
  const filters = useMemo(() => {
    if (egoDeath) return 'brightness(5) contrast(10) blur(20px) invert(1)';
    const hue = (intensity * 3.6) % 360;
    const blur = intensity > 40 ? (intensity - 40) / 10 : 0;
    const inv = intensity > 80 ? (intensity - 80) / 20 : 0;
    const contrast = 1 + (intensity / 50);
    return `hue-rotate(${hue}deg) blur(${blur}px) invert(${inv}) contrast(${contrast})`;
  }, [intensity, egoDeath]);

  return (
    <div 
      ref={containerRef}
      className="fixed inset-0 bg-black text-green-500 overflow-hidden font-mono flex flex-col items-center justify-center select-none"
      style={{ filter: filters, transition: 'filter 0.5s ease-out' }}
    >
      {/* Background Glitch Layer */}
      <div className="absolute inset-0 opacity-20 pointer-events-none z-0">
         <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />
      </div>

      {/* Floating Elements */}
      <div 
        className="absolute z-10 pointer-events-none text-red-600 font-bold opacity-30 text-8xl"
        style={{ 
            left: `${(mousePos.x / window.innerWidth) * 10}%`, 
            top: `${(mousePos.y / window.innerHeight) * 10}%`,
            transform: `rotate(${intensity}deg) scale(${1 + intensity/100})`,
        }}
      >
        ТИМОФЕЙ
      </div>

      <main className="z-20 w-full max-w-2xl p-6 bg-black/80 border border-green-900 shadow-2xl rounded-lg flex flex-col gap-4 relative">
        <header className="flex justify-between items-center border-b border-green-900 pb-2">
          <h1 className="text-xl tracking-tighter italic">
            <GlitchText text="BAD_TRIP_SIMULATOR_V.0.4" intensity={intensity} />
          </h1>
          <div className="text-xs opacity-50">STATUS: {intensity < 30 ? 'STABLE' : intensity < 70 ? 'DISSOCIATING' : 'CRITICAL'}</div>
        </header>

        {/* Chat History */}
        <div className="h-64 overflow-y-auto mb-4 p-2 space-y-3 scrollbar-hide">
          {messages.length === 0 && (
            <div className="text-center opacity-30 py-10 italic">
              "Он ждет, пока ты заговоришь..."
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] p-2 rounded ${m.role === 'user' ? 'bg-green-900/30 text-green-400' : 'bg-red-900/20 text-red-500 border border-red-900/50'}`}>
                <GlitchText text={m.text} intensity={m.role === 'model' ? intensity : 0} />
              </div>
            </div>
          ))}
          {isTyping && <div className="text-red-500 animate-pulse">Тимофей печатает кровью...</div>}
        </div>

        {/* Interaction Area */}
        <div className="flex flex-col gap-4">
          <div className="flex gap-2">
            <input 
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Спроси его о реальности..."
              className="flex-1 bg-black border border-green-900 p-2 outline-none focus:border-red-500 text-green-400 placeholder-green-900"
            />
            <button 
              onClick={sendMessage}
              className="bg-green-900/50 hover:bg-green-800 border border-green-700 px-4 py-2 transition-colors"
            >
              ОТПРАВИТЬ
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs uppercase flex justify-between">
              <span>Доза (Intensity)</span>
              <span>{Math.floor(intensity)}%</span>
            </label>
            <input 
              type="range" 
              min="0" 
              max="100" 
              value={intensity} 
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-red-600 bg-green-900/20 h-2 rounded-lg cursor-pointer"
            />
          </div>

          <button 
            onClick={triggerPanic}
            className="w-full py-3 bg-red-950 hover:bg-red-900 border border-red-600 text-red-500 font-bold tracking-widest text-sm transition-all active:scale-95"
          >
            КНОПКА ПАНИКИ
          </button>
        </div>
      </main>

      <footer className="z-20 mt-10 text-[10px] opacity-20 text-center uppercase tracking-[0.3em]">
        Timofey is watching your retina • {new Date().toLocaleTimeString()} • ERROR_CODE_0x666
      </footer>

      {/* Mouse Trail Canvas could go here, but CSS is lighter for this vibe */}
      <div 
        className="fixed w-10 h-10 border border-red-500 rounded-full pointer-events-none mix-blend-difference z-50 flex items-center justify-center transition-transform duration-75"
        style={{ left: mousePos.x - 20, top: mousePos.y - 20, transform: `scale(${1 + intensity/50})` }}
      >
        <div className="w-1 h-1 bg-red-500 rounded-full animate-ping" />
      </div>
    </div>
  );
};

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<BadTripApp />);
}
