/**
 * ══════════════════════════════════════════════════════════════
 * Audio Manager — دورة حياة الملفات الصوتية
 * ══════════════════════════════════════════════════════════════
 * مسؤول فقط عن: أين تُحفظ الملفات، كيف تُسمّى، ومتى تُحذف.
 * لا علاقة له بكيفية توليد الصوت (ذلك من مهمة ttsEngine).
 *
 * مجلدان:
 *  - queue/  : ملفات مُحضّرة مسبقاً لكل مريض في قائمة الانتظار (pregen_{id}.mp3)
 *              تُحذف تلقائياً عندما يخرج المريض من القائمة (نودي عليه أو أُلغي).
 *  - calls/  : الملف "الفعلي" الذي تشغّله الشاشة الآن (نسخة من ملف queue وقت النداء)
 *              تُحذف تلقائياً بعد انتهاء تشغيله بفترة أمان قصيرة.
 */
const fs = require('fs');
const path = require('path');
const config = require('../config');

const { queueDir, callsDir, publicPathPrefix } = config.audio;

function ensureDirs() {
    fs.mkdirSync(queueDir, { recursive: true });
    fs.mkdirSync(callsDir, { recursive: true });
}
ensureDirs();

function safeId(id) {
    return String(id).replace(/[^a-zA-Z0-9_-]/g, '');
}

/** المسار (بدون امتداد) الذي يجب أن يُخزَّن فيه صوت مُحضَّر مسبقاً لمريض معيّن */
function pregenBasePath(patientId) {
    return path.join(queueDir, `pregen_${safeId(patientId)}`);
}

function pregenFilePath(patientId) {
    return `${pregenBasePath(patientId)}.mp3`;
}

function pregenExists(patientId) {
    return fs.existsSync(pregenFilePath(patientId));
}

/** يبني رابطاً عاماً قابلاً للوصول من أي شاشة/متصفح على الشبكة */
function toPublicUrl(absoluteFilePath) {
    const relative = path.relative(path.join(queueDir, '..'), absoluteFilePath).replace(/\\/g, '/');
    return `${config.publicBaseUrl}${publicPathPrefix}/${relative}`;
}

/**
 * ينسخ ملف النداء المحضّر مسبقاً (أو أي ملف جاهز) إلى مجلد calls بمعرّف نداء جديد،
 * ويحذف ملفات النداء القديمة (باستثناء الجديد) بعد فترة أمان.
 * @returns {{filePath:string, url:string, callId:string}}
 */
function promoteToActiveCall(sourceFilePath, patientId) {
    const callId = `${safeId(patientId)}_${Date.now()}`;
    const destPath = path.join(callsDir, `call_${callId}.mp3`);
    fs.copyFileSync(sourceFilePath, destPath);

    // جدولة حذف ملف النداء هذا بعد انتهاء تشغيله (المدة تُحسب من حجم الملف تقريباً + هامش أمان)
    return { filePath: destPath, url: toPublicUrl(destPath), callId };
}

/** يحذف الملف المُحضَّر مسبقاً لمريض بعد استخدامه أو بعد خروجه من القائمة */
function removePregenFile(patientId) {
    const p = pregenFilePath(patientId);
    fs.rm(p, { force: true }, () => {});
}

function scheduleDelete(filePath, delayMs) {
    setTimeout(() => {
        fs.rm(filePath, { force: true }, () => {});
    }, Math.max(delayMs, 0)).unref();
}

/** يقدّر مدة تشغيل ملف MP3 بالميلي ثانية اعتماداً على حجمه وبت ريت التوليد (96kbps) */
function estimateDurationMs(filePath) {
    try {
        const { size } = fs.statSync(filePath);
        const BITRATE_BYTES_PER_SEC = (96 * 1000) / 8;
        return Math.round((size / BITRATE_BYTES_PER_SEC) * 1000);
    } catch {
        return 4000; // قيمة افتراضية آمنة
    }
}

/** تنظيف الملفات اليتيمة في queue/ التي لم تعد تخص أي مريض حالي في قائمة الانتظار */
function cleanupOrphanPregenFiles(validPatientIds) {
    const validSet = new Set(validPatientIds.map(safeId));
    let files;
    try {
        files = fs.readdirSync(queueDir);
    } catch {
        return;
    }
    for (const file of files) {
        const match = file.match(/^pregen_(.+)\.mp3$/);
        if (match && !validSet.has(match[1])) {
            fs.rm(path.join(queueDir, file), { force: true }, () => {});
        }
    }
}

/** تنظيف ملفات النداء القديمة في calls/ الأقدم من الحد الأقصى المسموح */
function cleanupOldCallFiles(maxAgeMs) {
    let files;
    try {
        files = fs.readdirSync(callsDir);
    } catch {
        return;
    }
    const now = Date.now();
    for (const file of files) {
        const fullPath = path.join(callsDir, file);
        try {
            const { mtimeMs } = fs.statSync(fullPath);
            if (now - mtimeMs > maxAgeMs) {
                fs.rm(fullPath, { force: true }, () => {});
            }
        } catch {
            /* تجاهل ملف قد يكون حُذف بالفعل */
        }
    }
}

module.exports = {
    pregenBasePath,
    pregenFilePath,
    pregenExists,
    promoteToActiveCall,
    removePregenFile,
    scheduleDelete,
    estimateDurationMs,
    cleanupOrphanPregenFiles,
    cleanupOldCallFiles,
    toPublicUrl,
    queueDir,
    callsDir,
};
