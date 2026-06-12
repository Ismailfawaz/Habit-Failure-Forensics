import React, { useState } from 'react';
import { X, Plus, Sparkles, Loader2 } from 'lucide-react';
import api from '../services/api';

const CreateHabitModal = ({ isOpen, onClose, onCreated }) => {
  const [form, setForm] = useState({
    name: '',
    description: '',
    goal: '',
    cue: '',
    micro_habit: '',
    reward: '',
    environment_context: '',
    identity_statement: '',
    schedule: { days: [], time: '08:00' }
  });
  const [submitting, setSubmitting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [aiIntercepted, setAiIntercepted] = useState(false);

  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const toggleDay = (day) => {
    setForm(prev => ({
      ...prev,
      schedule: {
        ...prev.schedule,
        days: prev.schedule.days.includes(day)
          ? prev.schedule.days.filter(d => d !== day)
          : [...prev.schedule.days, day]
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if ((!form.cue || !form.micro_habit) && !aiIntercepted) {
      setSuggesting(true);
      try {
        const res = await api.post('/habits/suggest', { name: form.name, goal: form.goal });
        if (res.data && (res.data.cue || res.data.micro_habit)) {
          setForm(prev => ({
            ...prev,
            cue: prev.cue || res.data.cue || '',
            micro_habit: prev.micro_habit || res.data.micro_habit || ''
          }));
          setAiIntercepted(true);
          return; // Stop and let user confirm
        }
      } catch (err) {
        console.error('Failed to get suggestions', err);
      } finally {
        setSuggesting(false);
      }
    }

    setSubmitting(true);
    try {
      await onCreated(form);
      setForm({ name: '', description: '', goal: '', cue: '', micro_habit: '', reward: '', environment_context: '', identity_statement: '', schedule: { days: [], time: '08:00' } });
      setAiIntercepted(false);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade" onClick={onClose} />
      <div className="glass-panel w-full max-w-lg max-h-[90vh] !overflow-y-auto p-6 relative z-10 space-y-5 animate-in">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">New Habit</h2>
          <button onClick={onClose} className="p-1 text-muted hover:text-text transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {aiIntercepted && (
          <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/20 text-secondary text-sm flex items-start gap-2 animate-in">
            <Sparkles className="w-5 h-5 shrink-0" />
            <p>We've auto-filled some <strong>AI suggestions</strong> for your missing fields. Review them and click confirm below to proceed.</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Habit Name" required>
            <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required placeholder="e.g. Morning Run" className="input-field" />
          </Field>

          <Field label="Goal">
            <input value={form.goal} onChange={e => setForm({...form, goal: e.target.value})} placeholder="What are you trying to achieve?" className="input-field" />
          </Field>

          <Field label="Trigger Cue">
            <input value={form.cue} onChange={e => setForm({...form, cue: e.target.value})} placeholder="What triggers this habit?" className="input-field" />
          </Field>

          <Field label="Micro Habit (Optional)">
            <input value={form.micro_habit} onChange={e => setForm({...form, micro_habit: e.target.value})} placeholder="e.g. Put on running shoes" className="input-field" />
          </Field>

          <Field label="Immediate Reward (Optional)">
            <input value={form.reward} onChange={e => setForm({...form, reward: e.target.value})} placeholder="e.g. Drink a glass of water" className="input-field" />
          </Field>

          <Field label="Identity Statement">
            <input value={form.identity_statement} onChange={e => setForm({...form, identity_statement: e.target.value})} placeholder="I am someone who..." className="input-field" />
          </Field>

          <Field label="Environment Context">
            <textarea value={form.environment_context} onChange={e => setForm({...form, environment_context: e.target.value})} placeholder="Describe your environment setup" className="input-field min-h-[80px] resize-none" />
          </Field>

          <Field label="Schedule">
            <div className="flex flex-wrap gap-2 mb-3">
              {DAYS.map(day => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    form.schedule.days.includes(day)
                      ? 'bg-primary/20 text-primary border-primary/30'
                      : 'bg-surface border-white/10 text-muted hover:border-white/20'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
            <input
              type="time"
              value={form.schedule.time}
              onChange={e => setForm({...form, schedule: {...form.schedule, time: e.target.value}})}
              className="input-field w-auto"
            />
          </Field>

          <button
            type="submit"
            disabled={submitting || suggesting || !form.name}
            className="w-full py-3 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-indigo-600 hover:from-primary hover:to-indigo-500 text-white font-medium shadow-lg hover:shadow-primary/25 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {suggesting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Fetching AI Suggestions...</>
            ) : submitting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Creating...</>
            ) : aiIntercepted ? (
              <><Sparkles className="w-4 h-4" /> Confirm & Create Habit</>
            ) : (
              <><Plus className="w-4 h-4" /> Create Habit</>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

const Field = ({ label, required, children }) => (
  <div>
    <label className="block text-sm font-medium text-muted mb-1">
      {label} {required && <span className="text-accent">*</span>}
    </label>
    {children}
  </div>
);

export default CreateHabitModal;
