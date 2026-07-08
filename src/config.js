require('dotenv').config();
const path = require('path');

function toInt(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : fallback;
}

const config = {
    port: toInt(process.env.PORT, 4000),
    publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'http://localhost:4000').replace(/\/+$/, ''),

    tts: {
        provider: process.env.TTS_PROVIDER || 'edge',
        edge: {
            voice: process.env.EDGE_TTS_VOICE || 'ar-DZ-IsmaelNeural',
            rate: process.env.EDGE_TTS_RATE || '-5%',
            pitch: process.env.EDGE_TTS_PITCH || '+0Hz',
        },
    },

    firebase: {
        databaseURL: process.env.FIREBASE_DATABASE_URL,
        serviceAccountPath: path.resolve(
            process.cwd(),
            process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json'
        ),
    },

    audio: {
        queueDir: path.join(__dirname, '..', 'public', 'audio', 'queue'),
        callsDir: path.join(__dirname, '..', 'public', 'audio', 'calls'),
        publicPathPrefix: '/audio', // static mount point in express
        callFileMaxAgeMs: toInt(process.env.CALL_FILE_MAX_AGE_MS, 180000),
        callAudioRepeat: toInt(process.env.CALL_AUDIO_REPEAT, 2),
        cleanupIntervalMs: toInt(process.env.CLEANUP_INTERVAL_MS, 30000),
    },
};

module.exports = config;
