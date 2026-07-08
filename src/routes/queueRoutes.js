const express = require('express');
const ttsEngine = require('../tts/ttsEngine');
const audioManager = require('../audio/audioManager');
const { buildAnnouncementText } = require('../tts/announcementText');

const router = express.Router();

/**
 * POST /api/queue/prepare
 * يُستدعى من لوحة الإدارة فور إضافة مريض إلى قائمة الانتظار في Firebase.
 * يبدأ توليد ملف الصوت في الخلفية فوراً (لا ننتظر انتهاءه) حتى يكون
 * جاهزاً مسبقاً عند الضغط على "استدعاء" لاحقاً، بدون أي تأخير محسوس.
 *
 * body: { id, name, number?, room?, doctor? }
 */
router.post('/prepare', (req, res) => {
    const { id, name, number, room, doctor } = req.body || {};

    if (!id || !name) {
        return res.status(400).json({ ok: false, error: 'id و name مطلوبان' });
    }

    // نرد فوراً على لوحة الإدارة — التوليد يحدث في الخلفية ولا يعطّل أي شيء
    res.status(202).json({ ok: true, status: 'generating_in_background', id });

    const text = buildAnnouncementText({ name, number, room, doctor });
    const outBase = audioManager.pregenBasePath(id);

    ttsEngine
        .synthesize(text, outBase)
        .then(() => {
            console.log(`[queue/prepare] تم تحضير الصوت مسبقاً للمريض ${id} (${name})`);
        })
        .catch((err) => {
            console.error(`[queue/prepare] فشل تحضير الصوت للمريض ${id}:`, err.message);
        });
});

/**
 * DELETE /api/queue/prepare/:id
 * اختياري: تنظيف فوري عند حذف مريض من القائمة دون استدعائه
 * (وإلا فدورة التنظيف الدورية ستحذفه تلقائياً خلال ثوانٍ على أي حال)
 */
router.delete('/prepare/:id', (req, res) => {
    audioManager.removePregenFile(req.params.id);
    res.json({ ok: true });
});

module.exports = router;
