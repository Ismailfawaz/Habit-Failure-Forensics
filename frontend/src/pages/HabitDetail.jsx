import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { ArrowLeft, BrainCircuit, CheckCircle2, XCircle, Loader2, Sparkles, ShieldAlert, Pencil, Pause, Play, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import ActivityHeatmap from '../components/ActivityHeatmap';
import EditHabitModal from '../components/EditHabitModal';

const HabitDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [habit, setHabit] = useState(null);
  const [failures, setFailures] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [toggling, setToggling] = useState(false);

  const reportsRef = useRef(null);
  const prevStatusRef = useRef(null);

  useEffect(() => {
    if (prevStatusRef.current === 'pending' && habit?.forensics_status !== 'pending' && failures.length > 0) {
      setTimeout(() => {
        reportsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300); // Slight delay to ensure DOM is updated
    }
    prevStatusRef.current = habit?.forensics_status;
  }, [habit?.forensics_status, failures.length]);

  const fetchDetail = async () => {
    try {
      const [habitRes, failRes, logRes] = await Promise.all([
        api.get(`/habits/${id}`),
        api.get(`/failures/habit/${id}`),
        api.get(`/habits/${id}/logs`)
      ]);
      setHabit(habitRes.data);
      setFailures(failRes.data);
      setLogs(logRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  // Poll for AI analysis results when status is pending
  useEffect(() => {
    let interval;
    if (habit?.forensics_status === 'pending') {
      interval = setInterval(() => {
        fetchDetail();
      }, 3000); // Check every 3 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [habit?.forensics_status, id]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalysisError('');
    try {
      await api.post(`/failures/analyze/${id}`);
      // Refresh to update the habit status to 'pending'
      await fetchDetail();
    } catch (err) {
      const msg = err.response?.data?.error || 'Analysis failed. Try again.';
      setAnalysisError(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRedesignResponse = async (failureId, action) => {
    try {
      await api.post(`/failures/${failureId}/redesign/${action}`);
      await fetchDetail(); // Re-fetch to update habit cue/goal and failure statuses instantly
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditSave = async (formData) => {
    await api.patch(`/habits/${id}`, formData);
    await fetchDetail();
  };

  const handleTogglePause = async () => {
    setToggling(true);
    try {
      await api.patch(`/habits/${id}`, { active: !habit.active });
      await fetchDetail();
    } finally {
      setToggling(false);
    }
  };

  const handleDelete = async () => {
    await api.delete(`/habits/${id}`);
    navigate('/');
  };

  if (loading) return <div className="text-muted animate-pulse p-8">Loading habit context...</div>;
  if (!habit) return <div className="text-accent p-8">Habit not found</div>;

  const completedCount = logs.filter(l => l.status === 'completed').length;
  const skippedCount = logs.filter(l => l.status === 'skipped').length;
  const totalLogs = logs.length;
  
  const createdDate = new Date(habit.created_at);
  createdDate.setHours(0,0,0,0);
  const todayDate = new Date();
  todayDate.setHours(0,0,0,0);
  
  const totalDays = Math.max(0, Math.ceil((todayDate - createdDate) / (1000 * 60 * 60 * 24)) + 1);
  const missedCount = totalDays > 0 ? Math.max(0, totalDays - completedCount - skippedCount) : 0;
  
  const countableDays = totalDays - skippedCount;
  const consistency = countableDays > 0 ? Math.round((completedCount / countableDays) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <Link to="/" className="inline-flex items-center gap-2 text-muted hover:text-text transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </Link>
      
      {/* Edit Modal */}
      {showEdit && (
        <EditHabitModal habit={habit} onClose={() => setShowEdit(false)} onSave={handleEditSave} />
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
          <div className="glass-panel w-full max-w-sm p-6 relative animate-in text-center">
            <Trash2 className="w-10 h-10 text-accent mx-auto mb-3" />
            <h3 className="text-lg font-bold">Delete "{habit.name}"?</h3>
            <p className="text-sm text-muted mt-2">This will permanently remove the habit and all its check-in history, failure reports, and redesign proposals. This cannot be undone.</p>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 py-2.5 border border-white/10 hover:bg-white/5 text-muted rounded-xl font-medium transition-all">
                Cancel
              </button>
              <button onClick={handleDelete} className="flex-1 py-2.5 bg-accent hover:bg-accent/90 text-white rounded-xl font-medium transition-all">
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Habit Overview */}
      <div className="glass-panel p-5 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{habit.name}</h1>
            <p className="text-lg text-muted mt-2">{habit.identity_statement}</p>
          </div>
          <div className="flex items-center flex-wrap gap-2">
            <button
              onClick={() => setShowEdit(true)}
              className="p-2.5 border border-white/10 hover:bg-white/10 hover:border-primary/30 rounded-xl transition-all group"
              title="Edit Habit"
            >
              <Pencil className="w-4 h-4 text-muted group-hover:text-primary transition-colors" />
            </button>
            <button
              onClick={handleTogglePause}
              disabled={toggling}
              className={clsx(
                "p-2.5 border rounded-xl transition-all group",
                habit.active
                  ? "border-white/10 hover:bg-yellow-500/10 hover:border-yellow-500/30"
                  : "border-success/20 bg-success/10 hover:bg-success/20"
              )}
              title={habit.active ? 'Pause Habit' : 'Resume Habit'}
            >
              {habit.active ? (
                <Pause className="w-4 h-4 text-muted group-hover:text-yellow-400 transition-colors" />
              ) : (
                <Play className="w-4 h-4 text-success" />
              )}
            </button>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="p-2.5 border border-white/10 hover:bg-accent/10 hover:border-accent/30 rounded-xl transition-all group"
              title="Delete Habit"
            >
              <Trash2 className="w-4 h-4 text-muted group-hover:text-accent transition-colors" />
            </button>
            <div className="px-4 py-2 bg-white/5 rounded-xl border border-white/10 text-center ml-2">
              <span className="block text-xs text-muted uppercase tracking-wider font-medium">Status</span>
              <span className={clsx("block mt-1 font-semibold", habit.active ? "text-success" : "text-yellow-400")}>
                {habit.active ? 'Active' : 'Paused'}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 mt-6 sm:mt-8">
          <div>
            <h3 className="text-sm font-medium text-muted mb-2 uppercase tracking-wide">Goal</h3>
            <p className="bg-surface/50 p-4 rounded-xl border border-white/5">{habit.goal || '—'}</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-muted mb-2 uppercase tracking-wide">Existing Cue</h3>
            <p className="bg-surface/50 p-4 rounded-xl border border-white/5">{habit.cue || '—'}</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-muted mb-2 uppercase tracking-wide">Micro Habit</h3>
            <p className="bg-surface/50 p-4 rounded-xl border border-white/5">{habit.micro_habit || '—'}</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-muted mb-2 uppercase tracking-wide">Immediate Reward</h3>
            <p className="bg-surface/50 p-4 rounded-xl border border-white/5">{habit.reward || '—'}</p>
          </div>
        </div>

        {/* Log Stats */}
        {totalDays > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mt-6 sm:mt-8 pt-6 border-t border-white/5">
            <div className="text-center">
              <p className="text-2xl font-bold text-success">{completedCount}</p>
              <p className="text-xs text-muted mt-1">Completed</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-accent">{missedCount}</p>
              <p className="text-xs text-muted mt-1">Missed</p>
            </div>
            <div className="text-center">
              <p className={clsx("text-2xl font-bold", consistency >= 70 ? "text-success" : consistency >= 40 ? "text-yellow-400" : "text-accent")}>
                {consistency}%
              </p>
              <p className="text-xs text-muted mt-1">Consistency</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-orange-400">{habit.current_streak || 0}</p>
              <p className="text-xs text-muted mt-1 flex items-center justify-center gap-1">Current <span className="text-[10px]">🔥</span></p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-500">{habit.peak_streak || 0}</p>
              <p className="text-xs text-muted mt-1 flex items-center justify-center gap-1">Peak <span className="text-[10px]">🏆</span></p>
            </div>
          </div>
        )}
      </div>

      {/* Activity Heatmap */}
      <ActivityHeatmap logs={logs} createdAt={habit.created_at} />

      {/* Analyze Button */}
      <div className="glass-panel p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-secondary/10 text-secondary rounded-lg">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold">AI Forensics Engine</h3>
            <p className="text-sm text-muted">Analyze this habit's failure patterns with Gemini AI</p>
          </div>
        </div>
        <button
          onClick={handleAnalyze}
          disabled={analyzing || habit.forensics_status === 'pending' || totalLogs === 0}
          className={clsx(
            "px-6 py-2.5 rounded-xl font-medium text-sm transition-all flex items-center gap-2",
            (analyzing || habit.forensics_status === 'pending')
              ? "bg-secondary/10 text-secondary cursor-wait"
              : "bg-gradient-to-r from-secondary to-primary hover:shadow-lg hover:shadow-secondary/20 text-white active:scale-[0.97]",
            (totalLogs === 0 && !analyzing && habit.forensics_status !== 'pending') && "opacity-50 cursor-not-allowed"
          )}
        >
          {analyzing || habit.forensics_status === 'pending' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {habit.forensics_status === 'pending' ? 'AI Analyzing patterns...' : 'Processing...'}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Analyze with AI
            </>
          )}
        </button>
      </div>

      {analysisError && (
        <div className="p-4 rounded-xl bg-accent/10 border border-accent/20 text-accent text-sm flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          {analysisError}
        </div>
      )}

      {/* AI Insights & Reports */}
      {failures.length > 0 && (
        <div className="space-y-6" ref={reportsRef}>
          <h2 className="text-xl font-semibold flex items-center gap-2 border-b border-white/5 pb-4">
            <BrainCircuit className="w-6 h-6 text-primary" />
            Habit Intelligence Reports
            <span className="text-sm text-muted font-normal ml-auto">{failures.length} report{failures.length > 1 ? 's' : ''}</span>
          </h2>
          {failures.map(failure => {
            const isCoaching = failure.trigger_type === 'manual_trigger';
            return (
            <div key={failure.id} className={clsx(
              "glass-panel overflow-hidden animate-in",
              isCoaching ? "border-secondary/20" : "border-accent/20"
            )}>
              <div className={clsx(
                "p-6 border-b",
                isCoaching ? "bg-secondary/10 border-secondary/20" : "bg-accent/10 border-accent/20"
              )}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className={clsx(
                      "text-xs font-bold uppercase tracking-wider mb-1 block",
                      isCoaching ? "text-secondary" : "text-accent"
                    )}>
                      {isCoaching ? 'Habit Coaching Insight' : `Failure Detected: ${failure.archetype}`}
                    </span>
                    <h3 className="text-xl font-bold">{failure.failure_mode}</h3>
                  </div>
                  {!isCoaching && (
                    <div className="flex flex-col items-center px-4 py-2 bg-background/50 rounded-xl border border-accent/20">
                      <span className={clsx(
                        "text-2xl font-bold",
                        failure.risk_score >= 80 ? "text-accent" : failure.risk_score >= 50 ? "text-yellow-400" : "text-success"
                      )}>
                        {failure.risk_score}
                      </span>
                      <span className="text-[10px] text-muted uppercase tracking-wider">Risk</span>
                    </div>
                  )}
                  {isCoaching && (
                    <div className="p-3 bg-secondary/20 text-secondary rounded-xl">
                      <Sparkles className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <p className="mt-4 text-sm text-text/90 leading-relaxed">{failure.explanation}</p>
                <div className="mt-4 p-4 bg-background/50 rounded-xl relative overflow-hidden">
                  <div className={clsx(
                    "absolute top-0 left-0 w-1 h-full",
                    isCoaching ? "bg-secondary/50" : "bg-accent/50"
                  )} />
                  <p className="text-xs text-muted font-mono whitespace-pre-wrap pl-2">
                    <span className={clsx("font-bold block mb-1", isCoaching ? "text-secondary/80" : "text-accent/80")}>
                      {isCoaching ? 'COACH OBSERVATION:' : 'DATA EVIDENCE:'}
                    </span>
                    {failure.why_this_diagnosis}
                  </p>
                </div>
                <p className="mt-3 text-xs text-muted">
                  Generated {new Date(failure.detected_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>

              {failure.redesign_proposals?.map(proposal => (
                <div key={proposal.id} className="p-6 bg-surface/50">
                  <h4 className="font-semibold text-lg mb-4 text-secondary flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" /> {isCoaching ? 'Recommended Optimizations' : 'Recommended Redesign Plan'}
                  </h4>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded bg-secondary/10 flex items-center justify-center font-bold text-secondary text-sm shrink-0">1</div>
                      <div>
                        <p className="font-medium">New Cue</p>
                        <p className="text-sm text-muted">{proposal.new_cue}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded bg-secondary/10 flex items-center justify-center font-bold text-secondary text-sm shrink-0">2</div>
                      <div>
                        <p className="font-medium">Micro Habit</p>
                        <p className="text-sm text-muted">{proposal.micro_habit}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded bg-secondary/10 flex items-center justify-center font-bold text-secondary text-sm shrink-0">3</div>
                      <div>
                        <p className="font-medium">Immediate Reward</p>
                        <p className="text-sm text-muted">{proposal.reward}</p>
                      </div>
                    </div>
                  </div>

                  {proposal.status === 'pending' ? (
                    <div className="mt-8 flex gap-4">
                      <button 
                        onClick={() => handleRedesignResponse(proposal.failure_id, 'accept')}
                        className="flex-1 py-3 bg-success/20 hover:bg-success/30 text-success font-medium rounded-xl transition-all flex justify-center items-center gap-2"
                      >
                        <CheckCircle2 className="w-5 h-5" /> Accept Redesign
                      </button>
                      <button 
                        onClick={() => handleRedesignResponse(proposal.failure_id, 'reject')}
                        className="flex-1 py-3 border border-white/10 hover:bg-white/5 text-muted hover:text-text font-medium rounded-xl transition-all flex justify-center items-center gap-2"
                      >
                        <XCircle className="w-5 h-5" /> Dismiss
                      </button>
                    </div>
                  ) : (
                    <div className="mt-6 p-4 rounded-xl border border-white/5 flex items-center justify-between">
                      <span className="text-sm font-medium text-muted">Status:</span>
                      <span className={clsx(
                        "px-3 py-1 rounded text-sm font-semibold uppercase",
                        proposal.status === 'accepted' ? "bg-success/20 text-success" : "bg-white/10 text-muted"
                      )}>
                        {proposal.status}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default HabitDetail;
