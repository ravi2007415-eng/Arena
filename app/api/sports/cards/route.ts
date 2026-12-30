import { randomUUID } from "node:crypto";
import { audience, fail, list, member, ok, person, personFields, spam, text, visiblePost } from "@/lib/community";
import { publishedPostFilter } from "@/lib/post-id";
import { canAccessOrganizer } from "@/lib/rbac";
import { validScore } from "@/lib/sports";
import type { Db } from "mongodb";

interface Line {
  _id:string;postId:string;playerId:string;points:number;assists:number;stops:number;side:string;award:boolean;
}
async function roster(db:Db,postId:string):Promise<string[]> {
  const entries=await db.collection("entries").find({postId,status:"accepted"},{projection:{userId:1,teamId:1}}).toArray();
  const clubs=await db.collection("teams").find({id:{$in:entries.map(e=>e.teamId)}},{projection:{members:1}}).toArray();
  return [...new Set([...entries.map(e=>e.userId),...clubs.flatMap(c=>list(c.members))])];
}

export async function GET(request:Request){
  return member(request,async(db,{userId})=>{
    const q=new URL(request.url).searchParams;
    const postId=q.get("postId"),playerId=q.get("playerId"),sport=q.get("sport");
    const access=await audience(db,userId);
    const matches=await db.collection("posts").find({
      ...publishedPostFilter(postId||undefined),type:"match",authorId:{$nin:access.hidden},
      ...(sport&&{sport}),...(!postId&&{result:{$exists:true,$ne:null}}),
    },{projection:{id:1,authorId:1},sort:{createdAt:-1},limit:500}).toArray();
    if(postId&&!matches.length)return fail("Match unavailable.",404);
    const ids=matches.map(m=>String(m.id??m._id));
    const [stats,players,notes]=await Promise.all([
      db.collection<Line>("scoreLines").find({postId:{$in:ids},playerId:{$nin:access.hidden,...(playerId&&{$eq:playerId})}}).toArray(),
      postId&&matches[0].authorId===userId?roster(db,postId):[] as string[],
      postId?db.collection("commentary").find({postId,authorId:matches[0].authorId},{sort:{createdAt:-1},limit:100,
        projection:{_id:0,id:1,body:1,period:1,createdAt:1,score:1}}).toArray():[],
    ]);
    const profiles=await db.collection("profiles").find({id:{$in:[...players,...stats.map(s=>s.playerId)],$nin:access.hidden}},
      {projection:personFields}).toArray();
    const rows=profiles.map(p=>{
      const lines=stats.filter(s=>s.playerId===p.id);
      const sum=(key:"points"|"assists"|"stops")=>lines.reduce((n,l)=>n+l[key],0);
      return {player:person(p),games:lines.length,points:sum("points"),assists:sum("assists"),stops:sum("stops"),
        awards:lines.filter(l=>l.award).length,side:postId?lines[0]?.side:undefined};
    }).sort((a,b)=>b.points-a.points||b.assists-a.assists||b.stops-a.stops||b.awards-a.awards);
    return ok({rows:rows.filter(r=>r.games),players:profiles.filter(p=>players.includes(p.id)).map(person),notes});
  });
}

export async function POST(request:Request){
  return member(request,async(db,{userId,role})=>{
    const b=await request.json().catch(()=>null);
    const postId=text(b?.postId);
    const post=postId&&await visiblePost(db,postId,userId,true);
    if(!post||post.type!=="match"||post.authorId!==userId||!canAccessOrganizer(role))return fail("Organizer required.",403);
    if(b.action==="note"){
      const body=text(b.body,301),period=text(b.period,25);
      if(!body||body.length>300||period.length>24||spam(body+period))return fail("Invalid commentary.");
      const notes=db.collection("commentary");
      if(await notes.countDocuments({postId,createdAt:{$gt:Date.now()-60000}})>=20)return fail("Slow down.",429);
      const score=post.live??post.result;
      await notes.insertOne({id:randomUUID(),postId,authorId:userId,body,period,createdAt:Date.now(),score:score?`${score.a} – ${score.b}`:""});
      return ok();
    }
    if(b.action==="delete"){
      await db.collection("commentary").deleteOne({postId,id:text(b.id),authorId:userId});
      return ok();
    }
    const playerId=text(b.playerId),side=text(b.side,61);
    const lines=db.collection<Line>("scoreLines");
    const _id=`${postId}:${playerId}`;
    if(b.action==="remove"){await lines.deleteOne({_id,postId});return ok();}
    if(b.action!=="line"||![b.points,b.assists,b.stops].every(validScore)||side.length>60||spam(side))return fail("Invalid score.");
    if(!(await roster(db,postId)).includes(playerId)||(await audience(db,userId)).hidden.includes(playerId))return fail("Unregistered player.",403);
    await lines.replaceOne({_id},{postId,playerId,side,points:b.points,assists:b.assists,stops:b.stops,award:b.award===true},{upsert:true});
    return ok();
  });
}
