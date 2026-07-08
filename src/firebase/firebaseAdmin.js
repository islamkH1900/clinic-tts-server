/**
 * تهيئة Firebase Admin SDK — يُستخدم من طرف الخادم فقط (وصول كامل للقراءة/الكتابة).
 * يحتاج ملف مفتاح حساب الخدمة (Service Account) الذي يُنشأ من:
 * Firebase Console → Project Settings → Service Accounts → Generate new private key
 */
const fs = require('fs');
const admin = require('firebase-admin');
const config = require('../config');

if (!fs.existsSync(config.firebase.serviceAccountPath)) {
    throw new Error(
        `لم يتم العثور على ملف مفتاح Firebase في: ${config.firebase.serviceAccountPath}\n` +
        `حمّله من Firebase Console → Project Settings → Service Accounts → Generate new private key\n` +
        `وضعه في المسار المحدد في FIREBASE_SERVICE_ACCOUNT_PATH داخل .env`
    );
}

const serviceAccount = require(config.firebase.serviceAccountPath);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: config.firebase.databaseURL,
});

const db = admin.database();

module.exports = { admin, db };
