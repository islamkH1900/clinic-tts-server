/**
 * ══════════════════════════════════════════════════════════════
 * Edge-TTS Provider
 * ══════════════════════════════════════════════════════════════
 * ينفّذ "عقد المزوّد" الموحّد (انظر ttsEngine.js).
 * يستخدم خدمة Microsoft Edge Read Aloud (مجانية، بدون مفتاح API)
 * عبر حزمة npm: msedge-tts
 *
 * أي مزوّد جديد (Google Cloud TTS, ElevenLabs, Amazon Polly...) يجب أن
 * يصدّر نفس الدالة `synthesizeToFile(text, outputBasePathNoExt, options)`
 * ويُعيد كائناً بنفس الشكل: { filePath, ext, mimeType }.
 * هذا هو العقد الوحيد الذي تعتمد عليه بقية التطبيق.
 */
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../../config');

const MIME_TYPE = 'audio/mpeg';
const EXT = 'mp3';

/**
 * @param {string} text - النص المراد نطقه
 * @param {string} outputBasePathNoExt - المسار الكامل للملف بدون امتداد (سيُضاف .mp3)
 * @param {object} [options]
 * @param {string} [options.voice] - يتجاوز الصوت الافتراضي من الإعدادات
 * @param {string} [options.rate]
 * @param {string} [options.pitch]
 * @returns {Promise<{filePath:string, ext:string, mimeType:string}>}
 */
async function synthesizeToFile(text, outputBasePathNoExt, options = {}) {
    const voice = options.voice || config.tts.edge.voice;
    const rate = options.rate || config.tts.edge.rate;
    const pitch = options.pitch || config.tts.edge.pitch;

    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

    // ملاحظة هامة: msedge-tts يكتب دائماً باسم ثابت "audio.mp3" داخل المجلد الذي
    // تعطيه إياه، لذلك يجب توليد كل ملف داخل مجلد مؤقت فريد لتفادي تصادم الطلبات
    // المتزامنة (مثلاً تحضير عدة مرضى في نفس اللحظة في الخلفية).
    const outputDir = path.dirname(outputBasePathNoExt);
    const tmpDir = path.join(outputDir, `.tmp_${crypto.randomUUID()}`);
    fs.mkdirSync(tmpDir, { recursive: true });

    try {
        const { audioFilePath } = await tts.toFile(tmpDir, text, { rate, pitch });
        const finalPath = `${outputBasePathNoExt}.${EXT}`;
        fs.mkdirSync(path.dirname(finalPath), { recursive: true });
        fs.renameSync(audioFilePath, finalPath);
        return { filePath: finalPath, ext: EXT, mimeType: MIME_TYPE };
    } finally {
        fs.rm(tmpDir, { recursive: true, force: true }, () => {});
    }
}

module.exports = { synthesizeToFile, EXT, MIME_TYPE };
