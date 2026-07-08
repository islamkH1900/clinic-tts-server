// ══════════════════════════════════════════════════════════════
// دمج لوحة الإدارة مع خادم النداء الصوتي (Node.js)
// ══════════════════════════════════════════════════════════════
// ملف لوحة الإدارة الأصلي لم يكن ضمن الملفات المرفوعة، لذلك هذا الملف
// عبارة عن دالتين جاهزتين للنسخ + شرح لمكان استدعائهما بالضبط.
// عدّل فقط قيمة API_BASE لتطابق عنوان خادم Node.js عندك.

const API_BASE = "http://localhost:4000"; // أو رابط الاستضافة لاحقاً

/**
 * 1) استدعِ هذه الدالة "فور" إضافة مريض جديد إلى قائمة الانتظار في Firebase
 *    (أي مباشرة بعد push()/set() على مسار queue/{id})
 *    هذا يبدأ توليد الصوت في الخلفية على الخادم منذ تلك اللحظة، بحيث يكون
 *    جاهزاً تماماً لاحقاً عند الضغط على "استدعاء" دون أي تأخير محسوس.
 *
 * مثال دمج مع الكود الحالي للوحة الإدارة:
 *
 *   const newRef = push(ref(db, 'queue'));
 *   await set(newRef, { name, number, startTime, endTime, timestamp: Date.now() });
 *   prepareCallAudio({ id: newRef.key, name, number });   // <-- السطر الجديد المطلوب
 */
async function prepareCallAudio({ id, name, number, room, doctor }) {
    try {
        await fetch(`${API_BASE}/api/queue/prepare`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, name, number, room, doctor }),
        });
    } catch (err) {
        // فشل الاتصال بالخادم لا يجب أن يوقف عمل لوحة الإدارة —
        // مسار الاحتياط في الخادم سيولّد الصوت وقت الاستدعاء مباشرة
        console.warn("تعذر تحضير الصوت مسبقاً:", err);
    }
}

/**
 * 2) استدعِ هذه الدالة عند الضغط على زر "استدعاء المريض / التالي".
 *    هي التي تحدّث Firebase (currentAnnouncement) برابط MP3 الجاهز،
 *    والشاشة تستمع لهذا التغيير وتشغّله فوراً.
 *
 *    ملاحظة: عدّل الكود الحالي الذي يستدعي المريض (تحديث currentPatient
 *    وقائمة الانتظار) بحيث يستدعي أيضاً callPatient() في نفس الخطوة —
 *    الجزء الخاص بـ Firebase (currentPatient/announced) يبقى كما هو
 *    لأن الشاشة تعتمد عليه لعرض "الآن يُخدم" وواجهة النداء المرئية،
 *    بينما هذه الدالة مسؤولة فقط عن تشغيل الصوت.
 *
 * مثال دمج:
 *
 *   await set(ref(db, 'currentPatient'), { name, number, startTime, endTime, announced: true });
 *   await callPatient({ id: patient.id, name: patient.name, number: patient.number }); // <-- السطر الجديد
 */
async function callPatient({ id, name, number, room, doctor }) {
    const res = await fetch(`${API_BASE}/api/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name, number, room, doctor }),
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "فشل استدعاء المريض");
    }
    return res.json(); // { ok, audioUrl, callId, estimatedDurationMs }
}

/**
 * 3) اختياري (تحسين إضافي): عند حذف مريض من القائمة يدوياً دون استدعائه،
 *    استدعِ هذه الدالة لتنظيف ملفه الصوتي المُحضَّر فوراً بدل انتظار
 *    دورة التنظيف التلقائية (تعمل كل 30 ثانية افتراضياً على أي حال).
 */
async function cancelPreparedAudio(id) {
    try {
        await fetch(`${API_BASE}/api/queue/prepare/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (err) {
        console.warn("تعذر حذف الصوت المُحضَّر:", err);
    }
}
