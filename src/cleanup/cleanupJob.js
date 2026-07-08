const config = require('../config');
const audioManager = require('../audio/audioManager');
const { db } = require('../firebase/firebaseAdmin');

/**
 * دورة تنظيف دورية:
 *  1) تقرأ قائمة الانتظار الحالية من Firebase مباشرة (لا تعتمد على لوحة الإدارة لإخبارها)
 *     وتحذف أي ملف "مُحضَّر مسبقاً" في queue/ يخص مريضاً لم يعد موجوداً في القائمة.
 *  2) تحذف ملفات النداء في calls/ الأقدم من الحد المسموح، كطبقة أمان إضافية
 *     (فوق الحذف المجدول لكل ملف على حدة في callRoutes).
 * الهدف: ضمان عدم تراكم آلاف الملفات الصوتية بمرور الوقت مهما حدث.
 */
function start() {
    const run = async () => {
        try {
            const snapshot = await db.ref('queue').once('value');
            const queueData = snapshot.val() || {};
            const validIds = Object.keys(queueData);
            audioManager.cleanupOrphanPregenFiles(validIds);
        } catch (err) {
            console.error('[cleanup] فشل قراءة قائمة الانتظار من Firebase:', err.message);
        }

        audioManager.cleanupOldCallFiles(config.audio.callFileMaxAgeMs);
    };

    run();
    const timer = setInterval(run, config.audio.cleanupIntervalMs);
    timer.unref();
    return timer;
}

module.exports = { start };
