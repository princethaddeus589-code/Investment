import { auth, db } from "./firebase.js";
export async function requireToken(req,res,next){
  try{
    const header=req.headers.authorization||"";
    if(!header.startsWith("Bearer ")) return res.status(401).json({error:"Authentication required."});
    req.identity=await auth.verifyIdToken(header.slice(7),true);
    next();
  }catch(e){return res.status(401).json({error:"Your session is invalid or expired. Please sign in again."});}
}
async function loadProfile(req,res,next){
  try{
    const snap=await db.collection("users").doc(req.identity.uid).get();
    if(!snap.exists) return res.status(403).json({error:"Account profile is not initialised."});
    req.profile=snap.data();
    next();
  }catch(e){console.error(e);res.status(500).json({error:"Could not load your account."});}
}
export const requireAuth=[requireToken,loadProfile];
export function requireAdmin(req,res,next){if(req.profile?.role!=="admin")return res.status(403).json({error:"Administrator access required."});next();}
