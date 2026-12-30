import { randomUUID } from "node:crypto";
import { audience, fail, list, member, ok, person, personFields, spam, text } from "@/lib/community";
import { profileSports } from "@/lib/discovery-db";
import { DISTRICTS } from "@/lib/districts";
import { canAccessOrganizer } from "@/lib/rbac";
import { SPORT_IDS } from "@/lib/sport-themes";
import { matchStart } from "@/lib/sports";
import { notify } from "../alerts";

interface Slot {
  _id:string; ground:string; groundKey:string; district:string; start:number; ownerId:string; sport:string; bookedBy?:string;
}
interface Club {
  id:string; ownerId:string; members:string[]; invitations:string[]; requests:string[]; name:string; sport:string;
}
export async function GET(request:Request){
  return member(request,async(db,{userId,role})=>{
    const query=new URL(request.url).searchParams, sport=query.get("sport")??"";
    if(!SPORT_IDS.some(s=>s===sport)) return fail("Unknown sport.");
    const access=await audience(db,userId);
    const excluded=[...access.hidden,...access.restricted];
    const [players,clubs,slots]=await Promise.all([
      db.collection("profiles").find({available:true,suspended:{$ne:true},deleting:{$ne:true},id:{$nin:[...excluded,userId]}},
        {projection:{...personFields,sports:1,position:1,experience:1},limit:500}).toArray(),
      db.collection<Club>("teams").find({sport,ownerId:{$nin:excluded},$or:[{ownerId:userId},{invitations:userId}]}).toArray(),
      db.collection<Slot>("groundSlots").find({sport,start:{$gt:Date.now()},$or:[{ownerId:{$nin:excluded}},{bookedBy:userId}]},
        {sort:{start:1},limit:500}).toArray(),
    ]);
    const bookings=await db.collection("profiles").find({id:{$in:slots.filter(s=>s.ownerId===userId).map(s=>s.bookedBy),$nin:access.blocked}},
      {projection:{id:1,displayName:1}}).toArray();
    return ok({
      canList:canAccessOrganizer(role),
      players:players.filter(p=>profileSports(p.sports).some(s=>s===sport)).map(p=>({
        ...person(p),position:p.position,experience:p.experience,
        eligible:clubs.filter(c=>c.ownerId===userId&&!c.members.includes(p.id)&&!list(c.invitations).includes(p.id)).map(c=>c.id),
      })),
      invites:clubs.filter(c=>c.ownerId!==userId).map(c=>({id:c.id,name:c.name})),
      slots:slots.map(s=>({id:s._id,ground:s.ground,district:s.district,start:s.start,owner:s.ownerId===userId,
        mine:s.bookedBy===userId,booked:!!s.bookedBy,by:s.ownerId===userId?bookings.find(p=>p.id===s.bookedBy)?.displayName:undefined})),
    });
  });
}

export async function POST(request:Request){
  return member(request,async(db,user)=>{
    const {userId,role}=user;
    const b=await request.json().catch(()=>null);
    const action=b?.action,id=text(b?.id,240);
    const access=await audience(db,userId);
    const denied=[...access.hidden,...access.restricted];
    const slots=db.collection<Slot>("groundSlots");
    if(action==="list"){
      if(!canAccessOrganizer(role)) return fail("Organizer required.",403);
      const ground=text(b.ground,81).replace(/\s+/g," "),district=text(b.district);
      const start=matchStart(text(b.date),text(b.time));
      if(ground.length<2||ground.length>80||spam(ground)||!DISTRICTS.some(d=>d.id===district)||!SPORT_IDS.includes(b.sport)||
        !/^\d\d:00$/.test(text(b.time))||!(start>Date.now()&&start<=Date.now()+365*86400000))return fail("Invalid slot.");
      await slots.createIndex({district:1,groundKey:1,start:1},{unique:true});
      try{
        const _id=randomUUID();
        await slots.insertOne({_id,ground,groundKey:ground.normalize("NFKC").toLowerCase(),start,district,ownerId:userId,sport:b.sport});
        return ok({id:_id});
      }catch(e){
        if(e instanceof Error&&"code" in e&&e.code===11000)return fail("Slot taken.",409);
        throw e;
      }
    }
    if(["reserve","release","remove"].includes(action)){
      const scope={_id:id,start:{$gt:Date.now()}};
      const changed=action==="remove" ? (await slots.deleteOne({...scope,ownerId:userId,bookedBy:{$exists:false}})).deletedCount :
        action==="release" ? (await slots.updateOne({...scope,bookedBy:userId},{$unset:{bookedBy:""}})).modifiedCount :
          (await slots.updateOne({...scope,ownerId:{$nin:[userId,...denied]},bookedBy:{$exists:false}},{$set:{bookedBy:userId}})).modifiedCount;
      return changed?ok():fail("Slot unavailable.",409);
    }
    const teams=db.collection<Club>("teams");
    const team=await teams.findOne({id,ownerId:{$nin:denied}});
    if(!team)return fail("Team unavailable.",404);
    if(action==="invite" && team.ownerId===userId){
      const target=text(b.target);
      const p=await db.collection("profiles").findOne({id:target,available:true},{projection:{sports:1}});
      if(!p||denied.includes(target)||!profileSports(p.sports).some(s=>s===team.sport))return fail("Player unavailable.",403);
      const change=await teams.updateOne({id,ownerId:userId,members:{$ne:target},invitations:{$ne:target},"invitations.49":{$exists:false}},
        {$addToSet:{invitations:target}});
      if(!change.modifiedCount)return fail("Invitation unavailable.",409);
      await notify(db,user,"team",team,target);
      return ok();
    }
    if(action==="accept"||action==="decline"){
      const change=await teams.updateOne({id,invitations:userId},action==="accept"?
        {$pull:{invitations:userId,requests:userId},$addToSet:{members:userId}}:{$pull:{invitations:userId}});
      if(!change.modifiedCount)return fail("Invitation unavailable.",409);
      await notify(db,user,"team",team,team.ownerId);
      return ok();
    }
    return fail("Not allowed.",403);
  });
}
