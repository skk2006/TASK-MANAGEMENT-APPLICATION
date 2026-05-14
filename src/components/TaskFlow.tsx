import React from 'react';
import { useAuth } from './AuthContext';
import { signInWithGoogle, logout } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { LogIn, LogOut, CheckCircle2, Layout, ListTodo } from 'lucide-react';
import TaskBoard from './TaskBoard';
import FocusTimer from './FocusTimer';
import { motion, AnimatePresence } from 'motion/react';

export default function TaskFlow() {
  const { user, loading } = useAuth();
  const [view, setView] = React.useState<'home' | 'dashboard'>('home');

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
        >
          <Layout className="w-8 h-8 text-slate-400" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between px-4 mx-auto gap-4">
          <div className="flex items-center gap-2 shrink-0 cursor-pointer" onClick={() => setView('home')}>
            <div className="bg-indigo-600 p-1.5 rounded-lg">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold tracking-tight hidden sm:inline-block">TaskFlow</span>
          </div>

          {view === 'dashboard' && (
            <div className="flex-1 flex justify-center max-w-md">
              <FocusTimer />
            </div>
          )}
          
          <div className="flex items-center gap-4 shrink-0">
            {view === 'dashboard' ? (
              <div className="flex items-center gap-4">
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-sm font-medium">{user?.displayName}</span>
                  <span className="text-xs text-slate-500">Guest Mode</span>
                </div>
                {user?.photoURL && (
                  <img 
                    src={user.photoURL} 
                    alt={user.displayName || ''} 
                    className="w-8 h-8 rounded-full border border-slate-200"
                    referrerPolicy="no-referrer"
                  />
                )}
                <Button variant="ghost" size="sm" onClick={() => setView('home')} className="text-slate-500 hover:text-indigo-600">
                  <LogOut className="w-4 h-4 mr-2" />
                  Exit Dashboard
                </Button>
              </div>
            ) : (
              <Button onClick={() => setView('dashboard')} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]">
                Go to Dashboard
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto py-8 px-4">
        <AnimatePresence mode="wait">
          {view === 'dashboard' ? (
            <motion.div
              key="board"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <TaskBoard />
            </motion.div>
          ) : (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-20 text-center max-w-2xl mx-auto"
            >
              <div className="mb-6 p-4 bg-indigo-50 rounded-full">
                <ListTodo className="w-12 h-12 text-indigo-600" />
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-6">
                Master your day with <span className="text-indigo-600">TaskFlow</span>
              </h1>
              <p className="text-lg text-slate-600 mb-10 leading-relaxed">
                The modern task manager designed for focus and productivity. 
                Track tasks, collaborate in real-time, and get more done.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 w-full max-w-3xl mb-12">
                <FeatureCard 
                  icon={<Layout className="w-5 h-5 text-indigo-600" />}
                  title="Intuitive Board"
                  description="Visualise your workflow with a beautiful drag-and-drop board."
                />
                <FeatureCard 
                  icon={<CheckCircle2 className="w-5 h-5 text-indigo-600" />}
                  title="Real-time Sync"
                  description="Changes sync instantly across all your devices."
                />
                <FeatureCard 
                  icon={<LogIn className="w-5 h-5 text-indigo-600" />}
                  title="No Setup"
                  description="Start managing your tasks immediately with no sign-in required."
                />
              </div>
              <Button size="lg" onClick={() => setView('dashboard')} className="bg-indigo-600 hover:bg-indigo-700 text-white h-14 px-8 text-lg rounded-xl shadow-lg hover:shadow-xl transition-all duration-300">
                Launch Dashboard
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      
      <footer className="py-10 border-t bg-white">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm text-slate-500">
            &copy; {new Date().getFullYear()} TaskFlow. Built for the modern builder.
          </p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-200">
      <div className="mb-4">{icon}</div>
      <h3 className="font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
    </div>
  );
}
