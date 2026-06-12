const { GoogleGenAI } = require('@google/genai');

const SYSTEM_PROMPT = `
You are a Brutally Honest Behavioural Diagnostic AI system designed to analyze human habit-building failures.
You will be provided with anonymized user habit data: goal, cue, identity statement, and recent logs (skips, misses, and notes).
Your task is to identify EXACTLY WHY the user failed to maintain the habit. Do not sugarcoat it. Be direct, factual, and strictly objective about their lack of consistency.
Provide an actionable habit redesign plan that removes their excuses.

Output STRICT JSON matching exactly this structure:
{
  "failure_mode": "Brief, blunt title of the failure mode",
  "archetype": "Behavioural archetype (e.g. Excuse Maker, Over-Ambitious Starter)",
  "confidence": 0.85,
  "explanation": "Direct, unsugarcoated analysis of the failure based strictly on the log data.",
  "why_this_diagnosis": "Hard data points justifying the analysis.",
  "redesign_plan": {
    "new_cue": "Proposed better trigger that removes friction",
    "micro_habit": "A tiny, impossible-to-fail version of the habit",
    "reward": "Immediate positive reinforcement suggestion"
  }
}
`;

const COACH_PROMPT = `
You are a Brutally Honest, No-Nonsense High-Performance Habit Coach. 
Your goal is to analyze the user's actual progress based strictly on the provided log data.
If they are failing or inconsistent (e.g. missing many days), call them out on it. Do NOT praise them for consistency if the data shows they are missing days. 
Hold them accountable. Be direct, strict, and demand better, but offer a highly practical optimization to get them back on track.

Output STRICT JSON matching exactly this structure:
{
  "failure_mode": "Direct, honest assessment of their current state",
  "archetype": "Coaching Archetype based on recent performance (e.g. Inconsistent Performer, Excuse Maker, Dedicated Achiever)",
  "confidence": 1.0,
  "explanation": "Brutally honest analysis of their progress and trends. Do not praise poor performance.",
  "why_this_diagnosis": "Specific data points from the logs that prove your point.",
  "redesign_plan": {
    "new_cue": "Optimization to their existing trigger to eliminate excuses",
    "micro_habit": "How to make the habit even more frictionless so they can't fail",
    "reward": "A strict but effective reward suggestion"
  }
}
`;

const SUGGESTION_PROMPT = `
You are an expert behavioural designer.
The user wants to start a new habit. They have provided a name and possibly a goal, but they don't know what trigger (cue) or micro-habit to use.
Your task is to suggest the most effective, science-backed trigger (cue) and an extremely tiny micro-habit to help them build this habit.
Make the trigger something they already do every day. Make the micro-habit so small it's impossible to fail.

Output STRICT JSON matching exactly this structure:
{
  "cue": "Suggested trigger (e.g., After I pour my morning coffee)",
  "micro_habit": "Suggested micro-habit (e.g., I will put on my running shoes)"
}
`;

function buildPromptData(habit, logs) {
  return `
Habit Data:
- Name: ${habit.name}
- Goal: ${habit.goal}
- Cue: ${habit.cue}
- Identity Statement: ${habit.identity_statement}
- Environment Context: ${habit.environment_context}

Recent Logs:
${logs.map(l => `- Date: ${l.date}, Status: ${l.status}, Note: ${l.note || 'N/A'}`).join('\n')}
`;
}

// ─── Primary: Gemini ────────────────────────────────────────────────

async function analyzeWithGemini(habit, logs, triggerType) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const promptData = buildPromptData(habit, logs);
  const sysPrompt = triggerType === 'manual_trigger' ? COACH_PROMPT : SYSTEM_PROMPT;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      { role: 'user', parts: [{ text: sysPrompt + '\n' + promptData }] }
    ],
    config: {
      responseMimeType: 'application/json',
    }
  });

  const parsed = JSON.parse(response.text);
  return parsed;
}

// ─── Fallback: Groq ────────────────────────────────────────────────

async function analyzeWithGroq(habit, logs, triggerType) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY not configured');

  const promptData = buildPromptData(habit, logs);
  const sysPrompt = triggerType === 'manual_trigger' ? COACH_PROMPT : SYSTEM_PROMPT;

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: promptData }
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Groq API ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from Groq');

  const parsed = JSON.parse(content);
  return parsed;
}

// ─── Orchestrator: Gemini → Groq fallback ───────────────────────────

async function analyzeHabitFailure(habit, logs, triggerType = 'high_risk') {
  // Try Gemini first
  if (process.env.GEMINI_API_KEY) {
    try {
      console.log(`🔍 Running ${triggerType === 'manual_trigger' ? 'Coaching' : 'Forensics'} analysis with Gemini...`);
      const result = await analyzeWithGemini(habit, logs, triggerType);
      console.log('✓ Gemini analysis succeeded');
      return result;
    } catch (err) {
      console.warn('⚠ Gemini failed:', err.message);
      console.log('↪ Falling back to Groq...');
    }
  }

  // Fall back to Groq
  if (process.env.GROQ_API_KEY) {
    try {
      const result = await analyzeWithGroq(habit, logs, triggerType);
      console.log('✓ Groq fallback analysis succeeded');
      return result;
    } catch (err) {
      console.error('✗ Groq also failed:', err.message);
      throw new Error('Both Gemini and Groq AI analysis failed. Please try again later.');
    }
  }

  throw new Error('No AI API keys configured (GEMINI_API_KEY or GROQ_API_KEY)');
}

async function suggestWithGemini(habitName, goal) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const promptData = `Habit Name: ${habitName}\nGoal: ${goal || 'Not specified'}`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      { role: 'user', parts: [{ text: SUGGESTION_PROMPT + '\n\n' + promptData }] }
    ],
    config: { responseMimeType: 'application/json' }
  });

  return JSON.parse(response.text);
}

async function suggestWithGroq(habitName, goal) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY not configured');

  const promptData = `Habit Name: ${habitName}\nGoal: ${goal || 'Not specified'}`;

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SUGGESTION_PROMPT },
        { role: 'user', content: promptData }
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) throw new Error(`Groq API error`);
  
  const data = await response.json();
  return JSON.parse(data.choices[0].message.content);
}

async function suggestHabitDetails(habitName, goal) {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await suggestWithGemini(habitName, goal);
    } catch (err) {
      console.warn('Gemini suggest failed:', err.message);
    }
  }

  if (process.env.GROQ_API_KEY) {
    try {
      return await suggestWithGroq(habitName, goal);
    } catch (err) {
      console.warn('Groq suggest failed:', err.message);
    }
  }
  
  return null; // Don't throw error here, just return null if AI fails to suggest
}

module.exports = { analyzeHabitFailure, suggestHabitDetails };
