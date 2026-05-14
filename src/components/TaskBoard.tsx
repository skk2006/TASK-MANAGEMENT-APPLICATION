import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from './AuthContext';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  addDoc, 
  updateDoc, 
  doc, 
  deleteDoc, 
  serverTimestamp,
  Timestamp 
} from 'firebase/firestore';
import { Task, TaskStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Plus, Search, Filter, MoreVertical, Trash2, Calendar as CalendarIcon, Clock, Timer, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion, AnimatePresence } from 'motion/react';
import { format, differenceInSeconds } from 'date-fns';
import { getTaskInsights } from '@/services/geminiService';
import { Sparkles, RefreshCw } from 'lucide-react';

const STICKY_COLORS = {
  todo: 'border-t-slate-400 bg-slate-50/50',
  'in-progress': 'border-t-indigo-400 bg-indigo-50/30',
  done: 'border-t-emerald-400 bg-emerald-50/30'
};

const PRIORITY_COLORS = {
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-rose-100 text-rose-700'
};

function TaskCountdown({ task }: { task: Task }) {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [isOverdue, setIsOverdue] = useState(false);

  useEffect(() => {
    if (task.status !== 'in-progress' || !task.startedAt || !task.estimatedMinutes) {
      if (timeLeft !== null) setTimeLeft(null);
      return;
    }

    const calculate = () => {
      // Defensive check for toDate
      const startedAt = task.startedAt;
      if (!startedAt) return;
      
      const start = startedAt && typeof startedAt.toDate === 'function' ? startedAt.toDate() : new Date((startedAt?.seconds ?? 0) * 1000);
      const now = new Date();
      const elapsed = Math.floor((now.getTime() - start.getTime()) / 1000);
      const totalSeconds = (task.estimatedMinutes || 0) * 60;
      const left = totalSeconds - elapsed;
      
      // If done, we don't show countdown
      if (task.status === 'done') {
        setTimeLeft(null);
        return;
      }

      setTimeLeft(Math.abs(left));
      setIsOverdue(left < 0);
    };

    calculate();
    console.log('Task countdown started for', task.id, 'with left', timeLeft);
    const interval = setInterval(calculate, 1000);
    return () => {
      console.log('Task countdown cleared for', task.id);
      clearInterval(interval);
    };
  }, [task.status, task.startedAt, task.estimatedMinutes]);

  if (timeLeft === null) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const displayTime = `${minutes.toString().padStart(2, '0')}.${seconds.toString().padStart(2, '0')}`;

  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider ${isOverdue ? 'bg-rose-500 text-white animate-pulse' : 'bg-indigo-100 text-indigo-700'}`}>
      <Timer className="w-3 h-3" />
      {isOverdue ? `LATE ${displayTime}` : displayTime}
    </div>
  );
}

export default function TaskBoard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [search, setSearch] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTask, setNewTask] = useState({ 
    title: '', 
    description: '', 
    priority: 'medium' as const,
    estimatedMinutes: '30'
  });
  const [insights, setInsights] = useState<string>('');
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchInsights = async () => {
    if (tasks.length === 0) return;
    setLoadingInsights(true);
    const text = await getTaskInsights(tasks);
    setInsights(text);
    setLoadingInsights(false);
  };

  useEffect(() => {
    if (tasks.length > 0 && !insights) {
      fetchInsights();
    }
  }, [tasks]);

  useEffect(() => {
    if (!user) return;

    const tasksRef = collection(db, 'tasks');
    const q = query(
      tasksRef, 
      where('ownerId', '==', user.uid)
      // Removed orderBy to avoid requiring a composite index
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const taskList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data({ serverTimestamps: 'estimate' })
      })) as Task[];
      setTasks(taskList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tasks');
    });

    return () => unsubscribe();
  }, [user]);

  const handleCreateTask = async () => {
    if (!user || !newTask.title.trim()) return;
    setIsCreating(true);
    setErrorMsg(null);

    try {
      await addDoc(collection(db, 'tasks'), {
        title: newTask.title,
        description: newTask.description || '',
        status: 'todo',
        priority: newTask.priority,
        estimatedMinutes: parseInt(newTask.estimatedMinutes) || 0,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setIsAddingTask(false);
      setNewTask({ title: '', description: '', priority: 'medium', estimatedMinutes: '30' });
    } catch (error: any) {
      console.error("Create task error:", error);
      setErrorMsg(error.message || "Failed to create task. Check your connection.");
      // We don't call handleFirestoreError here because we handle it locally for UI feedback
    } finally {
      setIsCreating(false);
    }
  };

  const updateTaskStatus = async (taskId: string, status: TaskStatus) => {
    try {
      console.log('Updating task status:', taskId, status);
      const updateData: any = {
        status,
        updatedAt: serverTimestamp()
      };

      if (status === 'in-progress') {
        updateData.startedAt = serverTimestamp();
      } else if (status === 'done') {
        updateData.completedAt = serverTimestamp();
      }

      await updateDoc(doc(db, 'tasks', taskId), updateData);
      console.log('Update successful');
    } catch (error) {
      console.error('Update failed:', error);
      handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
    }
  };

  const deleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
    }
  };

  const filteredTasks = tasks.filter(t => 
    t.title.toLowerCase().includes(search.toLowerCase()) || 
    t.description?.toLowerCase().includes(search.toLowerCase())
  );

  const columns: { id: TaskStatus, title: string }[] = [
    { id: 'todo', title: 'To Do' },
    { id: 'in-progress', title: 'In Progress' },
    { id: 'done', title: 'Done' }
  ];

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {insights && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-indigo-600 rounded-2xl p-4 text-white shadow-lg overflow-hidden flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <div className="bg-indigo-500 p-2 rounded-xl">
                <Sparkles className="w-5 h-5 text-indigo-100" />
              </div>
              <p className="text-sm font-medium leading-relaxed italic">
                "{insights}"
              </p>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={fetchInsights} 
              disabled={loadingInsights}
              className="text-indigo-200 hover:text-white hover:bg-indigo-500 shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loadingInsights ? 'animate-spin' : ''}`} />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input 
            placeholder="Search tasks..." 
            className="pl-10 bg-slate-50 border-none ring-offset-2 focus-visible:ring-indigo-600 transition-all"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <Dialog open={isAddingTask} onOpenChange={(open) => {
          setIsAddingTask(open);
          if (!open) {
            setErrorMsg(null);
            setNewTask({ title: '', description: '', priority: 'medium', estimatedMinutes: '30' });
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]">
              <Plus className="w-4 h-4 mr-2" />
              New Task
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-3xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold tracking-tight">Create New Task</DialogTitle>
            </DialogHeader>
            <div className="grid gap-6 py-4">
              {errorMsg && (
                <div className="bg-rose-50 text-rose-600 p-3 rounded-xl text-xs font-medium border border-rose-100 italic">
                  {errorMsg}
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="title" className="text-sm font-semibold text-slate-700">Title</Label>
                <Input 
                  id="title" 
                  autoFocus
                  placeholder="Review quarterly goals" 
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className="rounded-xl border-slate-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
              </div>
              <div className="flex gap-4">
                <div className="grid gap-2 flex-1">
                  <Label className="text-sm font-semibold text-slate-700">Estimate (mins)</Label>
                  <Input 
                    type="number"
                    value={newTask.estimatedMinutes}
                    onChange={(e) => setNewTask({ ...newTask, estimatedMinutes: e.target.value })}
                    className="rounded-xl border-slate-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>
                <div className="grid gap-2 flex-1">
                  <Label className="text-sm font-semibold text-slate-700">Priority</Label>
                  <Select 
                    value={newTask.priority} 
                    onValueChange={(val: any) => setNewTask({ ...newTask, priority: val })}
                  >
                    <SelectTrigger className="rounded-xl border-slate-200">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description" className="text-sm font-semibold text-slate-700">Description</Label>
                <textarea 
                  id="description"
                  className="min-h-[100px] w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:border-transparent transition-all"
                  placeholder="Detail the steps needed..."
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button 
                onClick={handleCreateTask} 
                disabled={isCreating}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-12 text-base font-semibold transition-all hover:scale-[1.01]"
              >
                {isCreating ? (
                  <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {isCreating ? "Creating..." : "Create Task"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        {columns.map(col => (
          <div key={col.id} className="flex flex-col gap-4">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <h2 className="font-bold tracking-tight text-slate-900">{col.title}</h2>
                <Badge variant="secondary" className="bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 text-[10px]">
                  {filteredTasks.filter(t => t.status === col.id).length}
                </Badge>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-900 rounded-full">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="flex flex-col gap-4 min-h-[500px]">
              <AnimatePresence>
                {filteredTasks
                  .filter(t => t.status === col.id)
                  .map((task, idx) => (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ delay: idx * 0.05 }}
                    >
                      <Card className={`group shadow-sm hover:shadow-md border-t-4 transition-all duration-200 cursor-pointer overflow-hidden rounded-2xl ${STICKY_COLORS[task.status]}`}>
                        <CardHeader className="p-4 pb-2">
                          <div className="flex items-start justify-between">
                            <div className="flex flex-wrap gap-1 items-center">
                              <Badge variant="secondary" className={`${PRIORITY_COLORS[task.priority]} text-[10px] rounded-md uppercase font-bold tracking-wider`}>
                                {task.priority}
                              </Badge>
                              <TaskCountdown task={task} />
                              {task.status === 'done' && (
                                <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none text-[10px] uppercase font-black">
                                  <CheckCircle2 className="w-3 h-3 mr-1" /> Completed
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-7 w-7 text-rose-500 hover:bg-rose-50 rounded-lg"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteTask(task.id);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                          <CardTitle className="text-base font-bold leading-tight line-clamp-2 mt-2">
                            {task.title}
                          </CardTitle>
                        </CardHeader>
                        {task.description && (
                          <CardContent className="p-4 pt-0">
                            <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                              {task.description}
                            </p>
                          </CardContent>
                        )}
                        <CardFooter className="p-4 pt-2 border-t border-slate-100/50 flex items-center justify-between">
                          <div className="flex items-center gap-3 text-[10px] text-slate-400 font-medium uppercase tracking-wide">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {task.createdAt ? format(task.createdAt.toDate(), 'HH:mm') : '...'}
                            </div>
                            <div className="flex items-center gap-1">
                              <CalendarIcon className="w-3 h-3" />
                              {task.createdAt ? format(task.createdAt.toDate(), 'MMM d') : '...'}
                            </div>
                          </div>
                          
                          <div className="flex gap-1">
                            {col.id !== 'todo' && (
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-7 text-[10px] bg-white border font-bold hover:bg-slate-50 rounded-lg px-2"
                                onClick={() => updateTaskStatus(task.id, col.id === 'done' ? 'in-progress' : 'todo')}
                              >
                                Move Back
                              </Button>
                            )}
                            {col.id !== 'done' && (
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-7 text-[10px] bg-indigo-600 text-white font-bold hover:bg-indigo-700 rounded-lg px-2"
                                onClick={() => updateTaskStatus(task.id, col.id === 'todo' ? 'in-progress' : 'done')}
                              >
                                {col.id === 'todo' ? 'Start' : 'Finish'}
                              </Button>
                            )}
                          </div>
                        </CardFooter>
                      </Card>
                    </motion.div>
                  ))
                }
              </AnimatePresence>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
