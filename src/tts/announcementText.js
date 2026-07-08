/**
 * يبني نص الإعلان الصوتي من بيانات المريض.
 * معزول في ملف واحد حتى يسهل تعديل صيغة النداء دون المساس بمنطق التوليد أو الاستدعاء.
 */
function buildAnnouncementText({ name, number, room, doctor }) {
    const parts = [];
    parts.push(`تنويه للمريض ${name}${number ? '، صاحب الرقم ' + number : ''}`);
    parts.push('يرجى التوجه إلى غرفة الكشف');
    if (room) parts.push(`رقم ${room}`);
    if (doctor) parts.push(`عند الدكتور ${doctor}`);
    return parts.join('، ') + '.';
}

module.exports = { buildAnnouncementText };
