const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');

const queueRoutes = require('./routes/queueRoutes');
const callRoutes = require('./routes/callRoutes');
const cleanupJob = require('./cleanup/cleanupJob');

const app = express();

app.use(cors());
app.use(express.json());

// تقديم الملفات الصوتية بشكل ثابت — الشاشة تشغّلها مباشرة عبر <audio src="...">
app.use(config.audio.publicPathPrefix, express.static(path.join(__dirname, '..', 'public', 'audio')));

app.get('/health', (req, res) => res.json({ ok: true, uptime: process.uptime() }));

app.use('/api/queue', queueRoutes);
app.use('/api/call', callRoutes);

app.use((err, req, res, next) => {
    console.error('خطأ غير متوقع:', err);
    res.status(500).json({ ok: false, error: 'خطأ داخلي في الخادم' });
});

app.listen(config.port, () => {
    console.log(`🎙️  خادم النداء الصوتي يعمل على المنفذ ${config.port}`);
    console.log(`   الرابط العام: ${config.publicBaseUrl}`);
    console.log(`   محرك TTS الحالي: ${config.tts.provider}`);
    cleanupJob.start();
    console.log('   ✅ دورة التنظيف التلقائي للملفات بدأت العمل');
});
