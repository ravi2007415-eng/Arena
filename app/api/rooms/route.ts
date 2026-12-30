import { randomUUID } from "node:crypto";
import { audience, fail, member, ok, visiblePost } from "@/lib/community";
import { isMessageId } from "@/lib/message-actions";
import { contactError, conversationFor } from "../messages/thread";
import { sendPush } from "@/lib/push";

interface Room {
  _id:string; host:string; session:string; video:boolean; expires:Date;
  guests: { id:string; token:string; expires:Date; offer?:string; answer?:string }[];
}

// Only exchange session descriptions. Audio and video go directly between peers.
export async function POST(request:Request) {
  return member(request,async(db,{userId})=>{
    const b=await request.json().catch(()=>null);
    if (!isMessageId(b?.id) || typeof b.broadcast!=="boolean") return fail("Invalid room.");
    const {id,broadcast,action}=b;
    const rooms=db.collection<Room>("mediaRooms");
    const key={_id:`${broadcast?"match":"call"}:${id}`};
    let target="";
    if (broadcast) {
      const match=await visiblePost(db,id,userId,true);
      if (!match || match.type!=="match" || match.result) return fail("Match unavailable.",404);
      target=match.authorId;
      if ((action==="start" && target!==userId) || (action==="join" && target===userId)) return fail("Invalid broadcaster.",403);
    } else {
      const access=await conversationFor(db,id,userId);
      if (!access || access.thread.groupName) return fail("Conversation unavailable.",404);
      target=access.recipientId;
      const denied=await contactError(db,userId,target);
      if (denied) return denied;
    }
    const now=new Date(),expires=new Date(+now+30000);
    if (action==="start") {
      await rooms.createIndex({expires:1},{expireAfterSeconds:0});
      await rooms.deleteOne({...key,expires:{$lte:now}});
      const session=randomUUID();
      const result=await rooms.updateOne(key,{$setOnInsert:{session,host:userId,video:broadcast||b.video===true,expires,guests:[]}},{upsert:true});
      if (!result.upsertedCount) return fail("Already active.",409);
      if (!broadcast) await sendPush(db,target,"messages",id);
      return ok({session});
    }
    const room=await rooms.findOne({...key,expires:{$gt:now}});
    if (action==="check") return ok({active:!!room && room.host!==userId,video:room?.video});
    if (!room) return fail("Ended.",410);
    const host=room.host===userId;
    const scope={...key,session:room.session};
    if (action==="join" && !host) {
      const token=randomUUID();
      await rooms.updateOne(scope,{$pull:{guests:{expires:{$lte:now}}}});
      const joined=await rooms.updateOne({...scope,"guests.id":{$ne:userId},[`guests.${broadcast?7:0}`]:{$exists:false}},
        {$push:{guests:{id:userId,token,expires}}});
      return joined.modifiedCount ? ok({session:room.session,token,video:room.video}) : fail("Room full.",409);
    }
    if (b.session!==room.session) return fail("Session changed.",410);
    const guest=room.guests.find(g=>g.token===b.token && g.expires>now && (host || g.id===userId));
    if (!host && !guest) return fail("Ended.",410);
    if (action==="leave") {
      if (host) await rooms.deleteOne(scope);
      else await rooms.updateOne(scope,{$pull:{guests:{id:userId,token:guest!.token}}});
      return ok();
    }
    if (action==="sync") {
      if (host) {
        const blocked=broadcast?(await audience(db,userId)).noContact:[];
        await rooms.updateOne(scope,{$set:{expires}});
        return ok({guests:room.guests.filter(g=>g.expires>now&&!blocked.includes(g.id)).map(g=>({token:g.token,answer:g.answer}))});
      }
      await rooms.updateOne({...scope,"guests.token":guest!.token},{$set:{"guests.$.expires":expires}});
      return ok({offer:guest!.offer});
    }
    if (guest && action===(host?"offer":"answer") && typeof b.sdp==="string" && b.sdp.startsWith("v=0") && b.sdp.length<48000) {
      await rooms.updateOne({...scope,"guests.token":guest.token},{$set:{[`guests.$.${action}`]:b.sdp}});
      return ok();
    }
    return fail("Invalid action.");
  });
}
