import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { db } from "./firebase.js";
import { requireToken, requireAuth, requireAdmin } from "./middleware.js";
import { createDepositAddress, broadcastWithdrawal } from "./walletProvider.js";

const app=express();
app.use(helmet());
app.use(cors({origin:(process.env.CLIENT_ORIGIN||"http://localhost:5173").split(",").map(s=>s.trim()),credentials:false}));
app.use(express.json({limit:"32kb"}));
app.use("/api",rateLimit({windowMs:60_000,limit:90,standardHeaders:true,legacyHeaders:false}));
const now=()=>new Date().toISOString();
const satsSchema=z.number().int().positive().max(2_100_000_000_000_000);
app.get("/health",(_req,res)=>res.json({ok:true,service:"SaveTrail API"}));

app.post("/api/account/bootstrap",requireToken,async(req,res)=>{
  const ref=db.collection("users").doc(req.identity.uid);
  const displayName=String(req.body?.displayName||"").slice(0,80);
  try{
    await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!snap.exists)tx.set(ref,{uid:req.identity.uid,email:req.identity.email||"",displayName,role:"user",createdAt:now()});
      else if(displayName&&!snap.data().displayName)tx.update(ref,{displayName});
    });
    res.json({ok:true});
  }catch(e){console.error(e);res.status(500).json({error:"Could not set up your account."});}
});

app.get("/api/dashboard",requireAuth,async(req,res)=>{
  const [ledgerSnap,plansSnap]=await Promise.all([
    db.collection("ledger").where("uid","==",req.identity.uid).get(),
    db.collection("savingsPlans").where("published","==",true).get()
  ]);
  const activity=ledgerSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const totalDepositsSats=activity.filter(x=>x.type==="deposit"&&x.status==="confirmed").reduce((s,x)=>s+x.amountSats,0);
  const totalWithdrawalsSats=activity.filter(x=>x.type==="withdrawal"&&x.status==="broadcast").reduce((s,x)=>s+x.amountSats,0);
  res.json({user:{uid:req.identity.uid,email:req.profile.email,displayName:req.profile.displayName,role:req.profile.role},balanceSats:totalDepositsSats-totalWithdrawalsSats,totalDepositsSats,totalWithdrawalsSats,activity,plans:plansSnap.docs.map(d=>({id:d.id,...d.data()}))});
});

app.post("/api/deposit-address",requireAuth,async(req,res)=>{
  try{const result=await createDepositAddress({uid:req.identity.uid});res.json(result);}
  catch(e){res.status(e.status||503).json({error:e.message||"Deposit address service unavailable."});}
});

app.post("/api/withdrawals",requireAuth,async(req,res)=>{
  const parsed=z.object({amountSats:satsSchema,address:z.string().min(14).max(120)}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:"Enter a valid amount and Bitcoin address."});
  const {amountSats,address}=parsed.data;
  const uid=req.identity.uid,ref=db.collection("withdrawals").doc();
  try{
    // One transaction, so two simultaneous requests cannot both spend the same balance.
    await db.runTransaction(async tx=>{
      const ledger=await tx.get(db.collection("ledger").where("uid","==",uid));
      const open=await tx.get(db.collection("withdrawals").where("uid","==",uid).where("status","in",["pending","approved_pending_provider"]));
      // Also serialises concurrent requests from this user.
      tx.update(db.collection("users").doc(uid),{lastWithdrawalRequestAt:now()});
      let available=0;
      ledger.docs.forEach(d=>{const x=d.data();if(x.status==="confirmed"&&x.type==="deposit")available+=x.amountSats;if(x.status==="broadcast"&&x.type==="withdrawal")available-=x.amountSats;});
      open.docs.forEach(d=>{available-=d.data().amountSats;});
      if(amountSats>available)throw Object.assign(new Error("Requested amount exceeds your available balance after open requests."),{status:400});
      tx.set(ref,{uid,email:req.profile.email,amountSats,address,status:"pending",createdAt:now()});
    });
    res.status(201).json({id:ref.id,status:"pending"});
  }catch(e){console.error(e);res.status(e.status||500).json({error:e.status?e.message:"Could not submit your request."});}
});

app.get("/api/admin/summary",requireAuth,requireAdmin,async(_req,res)=>{
  const [users,withdrawals,ledger]=await Promise.all([db.collection("users").get(),db.collection("withdrawals").orderBy("createdAt","desc").limit(100).get(),db.collection("ledger").get()]);
  const items=withdrawals.docs.map(d=>({id:d.id,...d.data()}));
  res.json({userCount:users.size,pendingCount:items.filter(x=>x.status==="pending").length,ledgerCount:ledger.size,withdrawals:items});
});

app.post("/api/admin/withdrawals/:id",requireAuth,requireAdmin,async(req,res)=>{
  const decision=req.body?.decision;
  if(!["approve","reject"].includes(decision))return res.status(400).json({error:"Decision must be approve or reject."});
  const ref=db.collection("withdrawals").doc(req.params.id);
  try{
    const result=await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)throw new Error("Withdrawal not found.");
      const item=snap.data();if(item.status!=="pending")throw new Error("This request has already been reviewed.");
      // Approval is only an authorisation state here. Broadcasting is deliberately blocked
      // until the provider adapter is implemented and independently tested.
      const status=decision==="approve"?"approved_pending_provider":"rejected";
      tx.update(ref,{status,reviewedAt:now(),reviewedBy:req.identity.uid});
      tx.set(db.collection("auditLogs").doc(),{action:`withdrawal_${decision}`,withdrawalId:ref.id,adminUid:req.identity.uid,createdAt:now()});
      return status;
    });
    if(result==="approved_pending_provider"){
      return res.json({status:result,message:"Approved for provider processing. No Bitcoin has been broadcast; provider integration is not enabled."});
    }
    res.json({status:result});
  }catch(e){res.status(400).json({error:e.message});}
});

app.post("/api/admin/withdrawals/:id/process",requireAuth,requireAdmin,async(req,res)=>{
  try{
    const ref=db.collection("withdrawals").doc(req.params.id),snap=await ref.get();
    if(!snap.exists||snap.data().status!=="approved_pending_provider")return res.status(400).json({error:"Withdrawal is not awaiting provider processing."});
    const result=await broadcastWithdrawal(snap.data());
    await ref.update({status:"broadcast",providerTxId:result.txid,processedAt:now()});
    res.json({status:"broadcast",txid:result.txid});
  }catch(e){res.status(e.status||503).json({error:e.message||"Provider processing unavailable."});}
});

const port=Number(process.env.PORT||4000);
app.listen(port,()=>console.log(`SaveTrail API listening on ${port}`));
