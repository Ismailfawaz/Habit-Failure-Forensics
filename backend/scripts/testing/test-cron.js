require('dotenv').config();
const { runNightlyEvaluation } = require('./services/advancedRiskEngine');

async function testNightly() {
    console.log("Forcing a simulation of the 02:00 UTC Risk Engine...");
    try {
        const stats = await runNightlyEvaluation();
        console.log("Simulation Finished. Final Stats:", stats);
        process.exit(0);
    } catch(err) {
        console.error("Simulation crashed:", err);
        process.exit(1);
    }
}

testNightly();
