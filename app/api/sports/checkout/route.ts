import { randomUUID } from "node:crypto";
import { fail, member, ok, text, visiblePost } from "@/lib/community";
import { matchStart } from "@/lib/sports";
import { notify } from "../alerts";
import { checkoutMode } from "@/lib/test-checkout";

interface Order {
  _id:string; postId:string; teamId:string; userId:string; amount:number; simulated:boolean; expires:Date;
}
export async function POST(request:Request) {
  return member(request,async(db,user)=>{
    const {userId}=user;
    const b=await request.json().catch(()=>null);
    const postId=text(b?.postId),teamId=text(b?.teamId);
    const match=postId&&await visiblePost(db,postId,userId,true);
    if(!match||match.type!=="match"||!match.tournament||!match.registrationINR||match.id!==postId)return fail("Tournament unavailable.",404);
    if(match.live||match.bracket||match.result||matchStart(match.date,match.time)<=Date.now())return fail("Registration closed.",409);
    if(!await db.collection("teams").findOne({id:teamId,sport:match.sport,ownerId:userId}))return fail("Team owner required.",403);
    const key=process.env.STRIPE_TEST_SECRET;
    const mode=checkoutMode(request);
    if(!mode)return fail("Test checkout unavailable.",503);
    const simulated=mode==="local";
    const amount=match.registrationINR;
    const orders=db.collection<Order>("testOrders");
    const entries=db.collection<{_id:string;postId:string;userId:string;teamId:string;status:string;testPaidINR:number;orderId:string}>("entries");
    const _id=`${postId}:${teamId}`;
    const existing=await entries.findOne({_id});
    if(existing)return existing.orderId===b.orderId&&existing.userId===userId?ok({paid:true}):fail("Already applied.",409);
    const headers={Authorization:`Bearer ${key}`};
    const endpoint="https://api.stripe.com/v1/checkout/sessions";
    if(b.action==="create"){
      await orders.createIndex({expires:1},{expireAfterSeconds:0});
      if(await orders.countDocuments({userId,expires:{$gt:new Date()}})>=20)return fail("Too many requests.",429);
      let orderId=randomUUID() as string,url="";
      if(!simulated){
        const origin=process.env.ARENA_PUBLIC_ORIGIN;
        if(!origin||!/^https:\/\/[a-z0-9.-]+$/i.test(origin))return fail("Checkout origin missing.",503);
        const page=`${origin}/${b.locale==="ta"?"ta":"en"}/post/${postId}`;
        const body=new URLSearchParams({mode:"payment",success_url:`${page}?checkout={CHECKOUT_SESSION_ID}&team=${teamId}#match`,
          cancel_url:`${page}#match`,"line_items[0][quantity]":"1","line_items[0][price_data][currency]":"inr",
          "line_items[0][price_data][unit_amount]":String(amount*100),"line_items[0][price_data][product_data][name]":match.title.en});
        const response=await fetch(endpoint,{method:"POST",body,headers,signal:AbortSignal.timeout(10000)});
        const data=await response.json();
        if(!response.ok||data.livemode!==false||!data.id?.startsWith("cs_test_")||!data.url?.startsWith("https://checkout.stripe.com/"))
          return fail("Checkout unavailable.",502);
        orderId=data.id;url=data.url;
      }
      await orders.insertOne({_id:orderId,postId,teamId,userId,amount,simulated,expires:new Date(Date.now()+86400000)});
      return ok({orderId,url,simulated});
    }
    const orderId=text(b.orderId,200);
    const order=await orders.findOne({_id:orderId,postId,teamId,userId,amount,simulated,expires:{$gt:new Date()}});
    if(!order||b.action!=="confirm")return fail("Order unavailable.",404);
    if(!simulated){
      const response=await fetch(`${endpoint}/${encodeURIComponent(orderId)}`,{headers,cache:"no-store",signal:AbortSignal.timeout(10000)});
      const data=await response.json();
      if(!response.ok||data.id!==orderId||data.livemode!==false||data.payment_status!=="paid"||
          data.currency!=="inr"||data.amount_total!==amount*100)return fail("Payment not verified.",402);
    }
    const change=await entries.updateOne({_id},{$setOnInsert:{postId,userId,teamId,status:"pending",testPaidINR:amount,orderId}},{upsert:true});
    if(change.upsertedCount)await notify(db,user,"registration",match,match.authorId);
    await orders.deleteMany({postId,teamId,userId});
    return ok({paid:true});
  });
}
