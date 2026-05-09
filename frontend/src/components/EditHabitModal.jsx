import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';

const EditHabitModal = ({ habit, onClose, onSave }) => {
  const [form, setForm] = useState({
    name: '',
    goal: '',
    cue: '',
    micro_habit: '',
    reward: '',
    identity_statement: '',
    environment_context: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (habit) {
      setForm({
        name: habit.name || '',
        goal: habit.goal || '',
        cue: habit.cue || '',
        micro_habit: habit.micro_habit || '',
        reward: habit.reward || '',
        identity_statement: habit.identity_statement || '',
        environment_context: habit.environment_context || '',
      });
    }
  }, [habit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade" onClick={onClose} />
      <div className="glass-panel w-full max-w-lg p-6 relative animate-in max-h-[90vh] !overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 p-1 text-muted hover:text-text transition-colors">
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold mb-6">Edit Habit</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Habit Name</label>
            <input
              type="text"
              value={form.name}
              onChange={e => setForm({...form, name: e.target.value})}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Goal</label>
            <textarea
              value={form.goal}
              onChange={e => setForm({...form, goal: e.target.value})}
              className="input-field min-h-[80px] resize-none"
              rows={3}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Trigger Cue</label>
            <input
              type="text"
              value={form.cue}
              onChange={e => setForm({...form, cue: e.target.value})}
              className="input-field"
              placeholder="e.g. After morning coffee"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Micro Habit (Optional)</label>
            <input
              type="text"
              value={form.micro_habit}
              onChange={e => setForm({...form, micro_habit: e.target.value})}
              className="input-field"
              placeholder="e.g. Put on running shoes"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Immediate Reward (Optional)</label>
            <input
              type="text"
              value={form.reward}
              onChange={e => setForm({...form, reward: e.target.value})}
              className="input-field"
              placeholder="e.g. Drink a glass of water"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Identity Statement</label>
            <input
              type="text"
              value={form.identity_statement}
              onChange={e => setForm({...form, identity_statement: e.target.value})}
              className="input-field"
              placeholder="e.g. I am a disciplined runner"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted mb-1.5">Environment Context</label>
            <input
              type="text"
              value={form.environment_context}
              onChange={e => setForm({...form, environment_context: e.target.value})}
              className="input-field"
              placeholder="e.g. Morning, at home, before work"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 border border-white/10 hover:bg-white/5 text-muted hover:text-text rounded-xl transition-all font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !form.name.trim()}
              className="flex-1 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-medium transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditHabitModal;
