import "dotenv/config";
import { auth, db } from "../src/firebase.js";
const email=(process.env.BOOTSTRAP_ADMIN_EMAIL||"").trim().toLowerCase();
if(!email){console.error("Set BOOTSTRAP_ADMIN_EMAIL in server/.env first.");process.exit(1);}
const user=await auth.getUserByEmail(email);
await db.collection("users").doc(user.uid).set({uid:user.uid,email:user.email,displayName:user.displayName||"",role:"admin",createdAt:new Date().toISOString()},{merge:true});
console.log(`Administrator role assigned to ${email}. Remove BOOTSTRAP_ADMIN_EMAIL from .env now.`);
