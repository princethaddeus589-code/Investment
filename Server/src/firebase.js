import admin from "firebase-admin";
import fs from "node:fs";
import path from "node:path";
const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./service-account.json";
if (!admin.apps.length) {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) });
  } else {
    const absolute = path.resolve(keyPath);
    if (!fs.existsSync(absolute)) throw new Error(`Firebase service account not found: ${absolute}`);
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(fs.readFileSync(absolute, "utf8"))) });
  }
}
export const db = admin.firestore();
export const auth = admin.auth();
