import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Target, Activity, Zap, AlertTriangle, ArrowRight, Plus, BrainCircuit, CircleCheckBig, CircleMinus, SkipForward, Check, Pause, Play, Plane } from 'lucide-react';
import CreateHabitModal from '../components/CreateHabitModal';
import CheckinModal from '../components/CheckinModal';
import NotificationToggle from '../components/NotificationToggle';
import MilestoneCelebration from '../components/MilestoneCelebration';

const Dashboard = () => {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [checkinHabit, setCheckinHabit] = useState(null);
  const [autoAlert, setAutoAlert] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const [todayLogs, setTodayLogs] = useState({});
  const { user } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'there';

  const fetchHabits = async () => {
    try {
      const [habitsRes, todayRes] = await Promise.all([
        api.get('/habits'),
        api.get('/habits/logs/today')
      ]);
      setHabits(habitsRes.data);
      setTodayLogs(todayRes.data);
    } catch (err) {
      console.error('Failed to load dashboard', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHabits();
  }, []);

  const handleCreateHabit = async (formData) => {
    await api.post('/habits', formData);
    await fetchHabits();
  };

  const handleCheckin = async (habitId, data) => {
    const res = await api.post(`/habits/${habitId}/checkin`, data);
    const result = res.data;

    // Milestone celebration
    if (result.milestone) {
      setCelebration({
        streak: result.milestone.streak,
        habitName: result.milestone.habitName
      });
    }

    if (result.auto_analysis?.triggered) {
      setAutoAlert({
        habitId,
        habitName: checkinHabit?.name,
        riskScore: result.auto_analysis.risk_score
      });
      setTimeout(() => setAutoAlert(null), 8000);
    }

    await fetchHabits();
  };

  const handlePauseHabit = async (habitId, isPaused) => {
    try {
      await api.patch(`/habits/${habitId}/pause`, { is_paused: isPaused });
      await fetchHabits();
    } catch (err) {
      console.error('Pause habit failed', err);
      alert('Failed to pause habit. Please ensure you have run the database migration.');
    }
  };

  const handleToggleVacation = async (enable) => {
    try {
      await api.post('/habits/vacation', { pause: enable });
      await fetchHabits();
    } catch (err) {
      console.error('Vacation mode toggle failed', err);
      alert('Failed to toggle Vacation Mode. Please ensure you have run the database migration.');
    }
  };

  if (loading) return <div className="text-muted animate-pulse">Loading forensics data...</div>;

  const activeCount = habits.filter(h => h.active).length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Greeting */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in">
        <div>
          <h2 className="text-2xl font-bold">Hello, <span className="bg-gradient-to-r from-secondary to-primary bg-clip-text text-transparent">{displayName}</span> 👋</h2>
          <p className="text-muted text-sm mt-1">Here's your habit forensics overview.</p>
        </div>
        <button
          onClick={() => handleToggleVacation(!habits.filter(h => h.active).every(h => h.is_paused))}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            habits.some(h => h.active && h.is_paused) 
            ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/30' 
            : 'bg-white/5 text-muted hover:bg-white/10 border border-white/10'
          }`}
        >
          <Plane className="w-4 h-4" />
          {habits.length > 0 && habits.filter(h => h.active).every(h => h.is_paused) ? 'End Vacation' : 'Vacation Mode'}
        </button>
      </div>
      {/* Auto-Analysis Alert */}
      {autoAlert && (
        <div className="glass-panel border-accent/30 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-accent/20 text-accent rounded-lg animate-pulse">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">
                ⚡ AI Failure Analysis Auto-Triggered
              </p>
              <p className="text-xs text-muted">
                "{autoAlert.habitName}" reached a risk score of {autoAlert.riskScore}. A forensic report has been generated.
              </p>
            </div>
          </div>
          <button
            onClick={() => { setAutoAlert(null); navigate(`/habit/${autoAlert.habitId}`); }}
            className="px-4 py-2 bg-accent/20 hover:bg-accent/30 text-accent rounded-xl text-sm font-medium transition-all shrink-0"
          >
            View Report
          </button>
        </div>
      )}

      {/* Stats Summary Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 flex flex-col justify-between group hover:border-primary/30 transition-all cursor-default">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-muted text-sm font-medium">Active Habits</p>
              <p className="text-3xl font-bold mt-1 text-text">{activeCount}</p>
            </div>
            <div className="p-3 bg-primary/10 text-primary rounded-xl group-hover:scale-110 transition-transform">
              <Target className="w-6 h-6" />
            </div>
          </div>
        </div>
        
        <div className="glass-panel p-6 flex flex-col justify-between group hover:border-success/30 transition-all cursor-default relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-success/5 rounded-full blur-2xl group-hover:bg-success/10 transition-colors pointer-events-none" />
          <div className="flex items-start justify-between relative z-10">
            <div>
              <p className="text-muted text-sm font-medium">Total Habits</p>
              <p className="text-3xl font-bold mt-1 text-text">{habits.length}</p>
            </div>
            <div className="p-3 bg-success/10 text-success rounded-xl group-hover:scale-110 transition-transform">
              <Activity className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="glass-panel p-6 flex flex-col justify-between group hover:border-accent/30 transition-all cursor-default relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full blur-2xl group-hover:bg-accent/10 transition-colors pointer-events-none" />
          <div className="flex items-start justify-between relative z-10">
            <div>
              <p className="text-muted text-sm font-medium">Tracking Since</p>
              <p className="text-3xl font-bold mt-1 text-text">
                {habits.length > 0 
                  ? new Date(habits[habits.length - 1]?.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                  : '—'}
              </p>
            </div>
            <div className="p-3 bg-accent/10 text-accent rounded-xl group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Habits List */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium flex items-center gap-4">
            Your Tracked Habits
            <NotificationToggle />
          </h2>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary rounded-xl transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Habit
          </button>
        </div>
        <div className="space-y-4">
          {habits.map((habit) => {
            const todayStatus = todayLogs[habit.id];
            const isLoggedToday = !!todayStatus;
            return (
            <div key={habit.id} className="glass-panel p-5 flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between hover:bg-surface/50 transition-colors">
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="font-semibold text-lg">{habit.name}</h3>
                  {/* Today's check-in status badge */}
                  {todayStatus === 'completed' && (
                    <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase tracking-wider rounded-md border border-emerald-500/25">
                      <CircleCheckBig className="w-3 h-3" /> Done Today
                    </span>
                  )}
                  {todayStatus === 'missed' && (
                    <span className="flex items-center gap-1 px-2 py-0.5 bg-rose-500/15 text-rose-400 text-[10px] font-bold uppercase tracking-wider rounded-md border border-rose-500/25">
                      <CircleMinus className="w-3 h-3" /> Missed Today
                    </span>
                  )}
                  {todayStatus === 'skipped' && (
                    <span className="flex items-center gap-1 px-2 py-0.5 bg-yellow-500/15 text-yellow-400 text-[10px] font-bold uppercase tracking-wider rounded-md border border-yellow-500/25">
                      <SkipForward className="w-3 h-3" /> Skipped Today
                    </span>
                  )}
                  {habit.risk_status === 'healthy' && (
                    <span className="px-2 py-0.5 bg-success/10 text-success text-[10px] font-bold uppercase tracking-wider rounded-md border border-success/20">
                      Healthy
                    </span>
                  )}
                  {habit.risk_status === 'at-risk' && (
                    <span className="px-2 py-0.5 bg-yellow-500/10 text-yellow-500 text-[10px] font-bold uppercase tracking-wider rounded-md border border-yellow-500/20">
                      At Risk
                    </span>
                  )}
                  {habit.risk_status === 'pre-failure' && (
                    <span className="px-2 py-0.5 bg-orange-500/10 text-orange-500 text-[10px] font-bold uppercase tracking-wider rounded-md border border-orange-500/20">
                      Caution
                    </span>
                  )}
                  {habit.risk_status === 'failed' && (
                    <span className="px-2 py-0.5 bg-accent/10 text-accent text-[10px] font-bold uppercase tracking-wider rounded-md border border-accent/20">
                      Failed
                    </span>
                  )}
                  {habit.current_streak > 0 && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-orange-400 bg-orange-400/10 px-2 py-0.5 rounded-md border border-orange-400/20">
                      🔥 {habit.current_streak}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted line-clamp-1">{habit.goal || habit.description || 'No goal set'}</p>
                {(habit.micro_habit || habit.reward) && (
                  <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    {habit.micro_habit && (
                      <span className="text-xs text-secondary bg-secondary/10 px-2 py-0.5 rounded border border-secondary/20">
                        <span className="font-semibold">Micro:</span> {habit.micro_habit}
                      </span>
                    )}
                    {habit.reward && (
                      <span className="text-xs text-accent bg-accent/10 px-2 py-0.5 rounded border border-accent/20">
                        <span className="font-semibold">Reward:</span> {habit.reward}
                      </span>
                    )}
                  </div>
                )}
                {habit.schedule && (
                  <div className="flex items-center gap-4 mt-2">
                    {habit.schedule.time && (
                      <span className="text-xs text-muted flex items-center gap-1">
                        <Zap className="w-3 h-3 text-secondary" />
                        {habit.schedule.time}
                      </span>
                    )}
                    {habit.schedule.days?.length > 0 && (
                      <span className="text-xs text-muted bg-white/5 px-2 py-0.5 rounded">
                        {habit.schedule.days.join(', ')}
                      </span>
                    )}
                  </div>
                )}
              </div>
              
              <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 sm:gap-3">
                {isLoggedToday ? (
                  <span className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm font-medium text-muted cursor-default">
                    <Check className="w-4 h-4 text-emerald-400" />
                    Logged
                  </span>
                ) : (
                  <button 
                    onClick={() => setCheckinHabit(habit)}
                    disabled={habit.is_paused}
                    className="flex-1 sm:flex-none flex items-center justify-center px-4 py-2 border border-white/10 hover:border-primary/50 hover:bg-primary/10 rounded-lg text-sm font-medium transition-all text-center disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Check-in
                  </button>
                )}
                <button
                  onClick={() => handlePauseHabit(habit.id, !habit.is_paused)}
                  className={`p-2 border rounded-lg transition-colors ${
                    habit.is_paused 
                    ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20' 
                    : 'border-white/10 bg-surface hover:bg-white/10 text-muted hover:text-text'
                  }`}
                  title={habit.is_paused ? 'Resume Habit' : 'Pause Habit'}
                >
                  {habit.is_paused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                </button>
                <Link to={`/habit/${habit.id}`} className="p-2 border border-white/10 bg-surface hover:bg-white/10 rounded-lg transition-colors group">
                  <ArrowRight className="w-5 h-5 text-muted group-hover:text-text transition-colors" />
                </Link>
              </div>
            </div>
          );})}
          {habits.length === 0 && (
            <div className="text-center p-12 border border-dashed border-white/10 rounded-2xl">
              <Target className="w-8 h-8 mx-auto text-muted mb-3" />
              <p className="text-muted">No habits tracked yet.</p>
              <button 
                onClick={() => setShowCreate(true)}
                className="mt-4 px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary rounded-lg transition-colors font-medium"
              >
                Create First Habit
              </button>
            </div>
          )}
        </div>
      </div>

      <CreateHabitModal isOpen={showCreate} onClose={() => setShowCreate(false)} onCreated={handleCreateHabit} />
      <CheckinModal isOpen={!!checkinHabit} onClose={() => setCheckinHabit(null)} habit={checkinHabit} onCheckin={handleCheckin} />
      {celebration && (
        <MilestoneCelebration
          streak={celebration.streak}
          habitName={celebration.habitName}
          onClose={() => setCelebration(null)}
        />
      )}
    </div>
  );
};

export default Dashboard;
