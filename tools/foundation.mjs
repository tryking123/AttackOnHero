import { doc,map,casc,spec,version,pack } from "./sc2.mjs";
const [action, label] = process.argv.slice(2);
try {
  if(action === "check"){
    console.log(doc.capabilities(),map.capabilities(),casc.configuration());
    console.log(await doc.terrainSet(spec.dependencies,spec.terrain.tileSet));
  } else if(action === "new"){
    const destination="maps/"+version(label);
    const plan=await doc.plan({...spec,destination});
    const check=await doc.validatePlan(plan.id);
    if (!check.valid || plan.authoredObjects || plan.authoredGameplayFunctions || plan.authoredTriggers) throw Error("Invalid base");
    console.log(plan.id, plan.foundation.build, plan.foundation.contentSha256);
    await doc.create(plan.id,true,"components");
    await doc.create(plan.id,false,"components");
    const inspected=await doc.inspect(destination);
    console.log("document.inspect", JSON.stringify(inspected).slice(0,600));
    if(!inspected.valid)throw Error("Foundation verification failed");
    await pack(destination,label);
  } else if(action === "pack") await pack("maps/"+version(label),label);
  else throw Error("Use check, new NAME, or pack NAME");
} finally { casc.close?.(); }
