import React, { useState } from 'react';
import { X, CheckCircle, MinusCircle, SkipForward } from 'lucide-react';

const CheckinModal = ({ isOpen, onClose, habit, onCheckin }) => {
  const [status, setStatus] = useState('completed');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);
  
  const today = new Date().toISOString().split('T')[0];
  const minDate = new Date();
  minDate.setDate(minDate.getDate() - 1); // 24-hour grace period
  const minDateStr = minDate.toISOString().split('T')[0];

  const statusOptions = [
    { value: 'completed', label: 'Completed', icon: CheckCircle, color: 'text-success bg-success/10 border-success/30' },
    { value: 'missed', label: 'Missed', icon: MinusCircle, color: 'text-accent bg-accent/10 border-accent/30' },
    { value: 'skipped', label: 'Skipped', icon: SkipForward, color: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCheckin(habit.id, { status, note, date });
      setNote('');
      setStatus('completed');
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !habit) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade" onClick={onClose} />
      <div className="glass-panel w-full max-w-md p-6 relative z-10 space-y-5 animate-in">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Check-in</h2>
            <p className="text-sm text-muted mt-0.5">{habit.name}</p>
          </div>
          <button onClick={onClose} className="p-1 text-muted hover:text-text transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-muted mb-2">Date</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              min={minDateStr}
              max={today}
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-2">Status</label>
            <div className="grid grid-cols-3 gap-3">
              {statusOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
                    status === opt.value ? opt.color : 'border-white/10 text-muted hover:border-white/20'
                  }`}
                >
                  <opt.icon className="w-5 h-5" />
                  <span className="text-xs font-medium">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1">Note (optional)</label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="How did it go? Any obstacles?"
              className="input-field min-h-[80px] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-primary to-indigo-600 hover:from-primary hover:to-indigo-500 text-white font-medium shadow-lg hover:shadow-primary/25 transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? 'Logging...' : 'Log Check-in'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CheckinModal;
