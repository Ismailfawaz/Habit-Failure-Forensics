import React, { useEffect, useState, useRef } from 'react';

const MILESTONES = {
  7:  { emoji: '🔥', title: '7-Day Streak!', subtitle: 'One full week of consistency — you\'re building momentum!', color: 'from-orange-500 to-amber-400' },
  15: { emoji: '⚡', title: '15-Day Streak!', subtitle: 'Two weeks strong! Your habit is becoming part of your identity.', color: 'from-cyan-400 to-blue-500' },
  30: { emoji: '🏆', title: '30-Day Streak!', subtitle: 'A full month! This habit is locked in. You\'re unstoppable.', color: 'from-yellow-400 to-orange-500' },
};

// Simple confetti particle system
const Confetti = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#06B6D4', '#8B5CF6', '#F59E0B', '#10B981', '#EF4444', '#EC4899', '#3B82F6'];
    const particles = [];

    for (let i = 0; i < 150; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        w: Math.random() * 8 + 4,
        h: Math.random() * 6 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        vy: Math.random() * 3 + 2,
        vx: (Math.random() - 0.5) * 2,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10,
        opacity: 1,
      });
    }

    let animId;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;

      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx;
        p.rotation += p.rotationSpeed;
        p.vy += 0.05; // gravity

        if (p.y > canvas.height + 20) {
          p.opacity -= 0.02;
        }

        if (p.opacity <= 0) continue;
        alive = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (alive) {
        animId = requestAnimationFrame(animate);
      }
    };

    animate();
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-[60] pointer-events-none"
    />
  );
};

const MilestoneCelebration = ({ streak, habitName, onClose }) => {
  const [visible, setVisible] = useState(false);
  const milestone = MILESTONES[streak];

  useEffect(() => {
    // Animate in
    requestAnimationFrame(() => setVisible(true));

    // Auto-dismiss after 6 seconds
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 400);
    }, 6000);

    return () => clearTimeout(timer);
  }, [onClose]);

  if (!milestone) return null;

  return (
    <>
      <Confetti />
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[61] bg-black/60 backdrop-blur-sm transition-opacity duration-400 ${visible ? 'opacity-100' : 'opacity-0'}`}
        onClick={() => { setVisible(false); setTimeout(onClose, 400); }}
      />
      {/* Card */}
      <div className={`fixed inset-0 z-[62] flex items-center justify-center p-4 pointer-events-none`}>
        <div
          className={`pointer-events-auto max-w-sm w-full rounded-2xl border border-white/10 bg-surface/95 backdrop-blur-xl shadow-2xl p-8 text-center transition-all duration-500 ${
            visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-90 translate-y-8'
          }`}
        >
          {/* Glow ring */}
          <div className={`mx-auto w-24 h-24 rounded-full bg-gradient-to-br ${milestone.color} flex items-center justify-center mb-5 shadow-lg animate-pulse`}>
            <span className="text-5xl">{milestone.emoji}</span>
          </div>

          <h2 className={`text-3xl font-extrabold bg-gradient-to-r ${milestone.color} bg-clip-text text-transparent`}>
            {milestone.title}
          </h2>

          <p className="text-muted text-sm mt-3 leading-relaxed">
            {milestone.subtitle}
          </p>

          <div className="mt-4 px-4 py-2 rounded-xl bg-white/5 border border-white/10 inline-block">
            <span className="text-xs text-muted uppercase tracking-wider">Habit: </span>
            <span className="text-sm font-semibold text-text">{habitName}</span>
          </div>

          <button
            onClick={() => { setVisible(false); setTimeout(onClose, 400); }}
            className={`mt-6 w-full py-3 rounded-xl bg-gradient-to-r ${milestone.color} text-white font-semibold transition-all hover:shadow-lg active:scale-[0.97]`}
          >
            Keep Going! 🚀
          </button>
        </div>
      </div>
    </>
  );
};

export default MilestoneCelebration;
