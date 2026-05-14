import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, Timer, Coffee, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function FocusTimer() {
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'focus' | 'break'>('focus');

  useEffect(() => {
    let interval: any;

    if (isActive && totalSeconds > 0) {
      interval = setInterval(() => {
        setTotalSeconds((prev) => {
          if (prev <= 1) {
            setIsActive(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (totalSeconds === 0) {
      setIsActive(false);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isActive, totalSeconds === 0]);

  const toggleTimer = () => {
    if (totalSeconds > 0) {
      setIsActive(!isActive);
    }
  };

  const resetTimer = useCallback((mins: number) => {
    setTotalSeconds(mins * 60);
    setIsActive(false);
  }, []);

  const formatTime = (ts: number) => {
    const m = Math.floor(ts / 60);
    const s = ts % 60;
    return `${m.toString().padStart(2, '0')}.${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center gap-3 bg-slate-100/50 p-1.5 rounded-2xl border border-slate-200">
      <div className="flex items-center gap-2 px-3">
        <div className={`p-1 rounded-md ${mode === 'focus' ? 'bg-indigo-100 text-indigo-600' : 'bg-emerald-100 text-emerald-600'}`}>
          {mode === 'focus' ? <Zap className="w-3.5 h-3.5" /> : <Coffee className="w-3.5 h-3.5" />}
        </div>
        <span className="font-mono font-bold text-slate-700 tabular-nums min-w-[50px] text-center">
          {formatTime(totalSeconds)}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={toggleTimer}
          disabled={totalSeconds === 0}
          className={`h-8 w-8 rounded-xl transition-all ${isActive ? 'text-amber-600 bg-amber-50' : 'text-indigo-600 bg-white shadow-sm disabled:opacity-50'}`}
        >
          {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </Button>

        <div className="flex gap-1 h-8 bg-white/50 p-0.5 rounded-xl border border-slate-200">
           <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => { setMode('focus'); resetTimer(25); }}
            className={`h-7 px-2 text-[10px] font-bold rounded-lg ${mode === 'focus' && totalSeconds === 25 * 60 ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'text-slate-500'}`}
          >
            25m
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => { setMode('break'); resetTimer(5); }}
            className={`h-7 px-2 text-[10px] font-bold rounded-lg ${mode === 'break' && totalSeconds === 5 * 60 ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'text-slate-500'}`}
          >
            5m
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => { resetTimer(0); }}
            className="h-7 w-7 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <RotateCcw className="w-3 h-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
