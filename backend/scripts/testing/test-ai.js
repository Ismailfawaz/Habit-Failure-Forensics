require('dotenv').config();
const ai = require('../../services/ai');

(async () => {
  try {
    console.log('Invoking suggestHabitDetails with Gemini/Groq keys...');
    const result = await ai.suggestHabitDetails('Test habit', 'Test goal');
    console.log('Result:', JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (err) {
    console.error('AI test failed:', err);
    process.exit(1);
  }
})();
