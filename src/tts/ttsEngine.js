/**
 * ══════════════════════════════════════════════════════════════
 * TTS Engine — الواجهة الموحّدة (Facade)
 * ══════════════════════════════════════════════════════════════
 * هذا هو الملف الوحيد الذي يجب أن تتعامل معه بقية أجزاء التطبيق
 * (routes) عند الحاجة لتوليد صوت. لا أحد خارج هذا الملف يعرف
 * أي مزوّد TTS يُستخدم فعلياً تحت الغطاء.
 *
 * لإضافة مزوّد جديد مستقبلاً (Google Cloud TTS, ElevenLabs, Amazon Polly...):
 *   1) أنشئ ملفاً جديداً في ./providers/xxxProvider.js يصدّر:
 *        async function synthesizeToFile(text, outputBasePathNoExt, options)
 *        => يُعيد { filePath, ext, mimeType }
 *   2) أضفه إلى PROVIDERS بالأسفل.
 *   3) غيّر TTS_PROVIDER في ملف .env إلى اسمه.
 *   لن تحتاج لتعديل أي سطر آخر في المشروع.
 */
const config = require('../config');

const PROVIDERS = {
    edge: () => require('./providers/edgeTtsProvider'),
    // google: () => require('./providers/googleTtsProvider'),
    // elevenlabs: () => require('./providers/elevenLabsProvider'),
};

function loadProvider() {
    const name = config.tts.provider;
    const factory = PROVIDERS[name];
    if (!factory) {
        throw new Error(
            `مزوّد TTS غير معروف: "${name}". المزوّدات المتاحة: ${Object.keys(PROVIDERS).join(', ')}`
        );
    }
    return factory();
}

/**
 * يولّد ملف MP3 من نص عربي ويحفظه في المسار المطلوب.
 * @param {string} text
 * @param {string} outputBasePathNoExt - مسار كامل بدون امتداد
 * @param {object} [options]
 * @returns {Promise<{filePath:string, ext:string, mimeType:string}>}
 */
async function synthesize(text, outputBasePathNoExt, options = {}) {
    if (!text || !text.trim()) {
        throw new Error('النص المراد نطقه فارغ');
    }
    const provider = loadProvider();
    return provider.synthesizeToFile(text.trim(), outputBasePathNoExt, options);
}

module.exports = { synthesize };
