const express = require('express');
const ttsEngine = require('../tts/ttsEngine');
const audioManager = require('../audio/audioManager');
const { buildAnnouncementText } = require('../tts/announcementText');
const config = require('../config');
const { db } = require('../firebase/firebaseAdmin');

const router = express.Router();

/**
 * POST /api/call
 * يُستدعى من لوحة الإدارة عند الضغط على زر "استدعاء المريض / التالي".
 *
 * المنطق:
 *  1) لو كان الصوت مُحضَّراً مسبقاً (من مرحلة الإضافة للقائمة) → يُستخدم فوراً، بدون أي انتظار.
 *  2) لو لم يكن جاهزاً لأي سبب (حالة نادرة) → يُولَّد الآن فوراً (fallback متزامن).
 *  3) يُنسخ الملف إلى مجلد "النداءات الحالية"، ويُحدَّث Firebase برابط الملف الجديد فقط
 *     (وليس عبر speechSynthesis إطلاقاً).
 *  4) تُجدوَل عملية حذف الملف تلقائياً بعد انتهاء تشغيله بهامش أمان.
 *
 * body: { id, name, number?, room?, doctor? }
 */
router.post('/', async (req, res) => {
    const { id, name, number, room, doctor } = req.body || {};

    if (!id || !name) {
        return res.status(400).json({ ok: false, error: 'id و name مطلوبان' });
    }

    try {
        let sourceFilePath;

        if (audioManager.pregenExists(id)) {
            // الحالة المثالية: الملف جاهز مسبقاً منذ إضافة المريض للقائمة
            sourceFilePath = audioManager.pregenFilePath(id);
        } else {
            // احتياطي: نولّد الآن فور الطلب (تأخير طفيف فقط في هذه الحالة النادرة)
            console.warn(`[call] لا يوجد صوت مُحضَّر مسبقاً للمريض ${id}، يتم التوليد الآن...`);
            const text = buildAnnouncementText({ name, number, room, doctor });
            const generated = await ttsEngine.synthesize(text, audioManager.pregenBasePath(id));
            sourceFilePath = generated.filePath;
        }

        const { filePath: callFilePath, url, callId } = audioManager.promoteToActiveCall(sourceFilePath, id);

        // تحديث Firebase بالرابط الجديد فقط — الشاشة تستمع لهذا المسار وتشغّله بـ <audio>
        await db.ref('currentAnnouncement').set({
            id,
            callId,
            name,
            number: number || null,
            audioUrl: url,
            repeat: config.audio.callAudioRepeat,
            createdAt: Date.now(),
        });

        // الملف المُحضَّر مسبقاً لم يعد مطلوباً بعد الاستدعاء
        audioManager.removePregenFile(id);

        // حذف تلقائي لملف النداء بعد انتهاء تشغيله (يتكرر repeat مرات) + هامش أمان
        const singlePlayMs = audioManager.estimateDurationMs(callFilePath);
        const totalPlayMs = singlePlayMs * config.audio.callAudioRepeat + 3000;
        audioManager.scheduleDelete(callFilePath, totalPlayMs);

        res.json({ ok: true, audioUrl: url, callId, estimatedDurationMs: totalPlayMs });
    } catch (err) {
        console.error('[call] فشل استدعاء المريض:', err);
        res.status(500).json({ ok: false, error: 'فشل توليد أو نشر ملف النداء الصوتي' });
    }
});

module.exports = router;
