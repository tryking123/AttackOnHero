import { map, root, mod, version } from "./sc2.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
const { inspectArchive, extractArchive, directoryManifest } = await mod("archive/archiveAdapter");
const { PlayersDocument } = await mod("modules/settings/players");
const { PlacementDocument } = await mod("core/formats/placementDocument");
const { normalizeCustomScriptLayout } = await mod("modules/trigger/scriptLayout");
const name=version(process.argv[2]);
const folder="maps/"+name;
const file=path.join(root, "dist", name+".SC2Map");
const unpacked=path.join(root,".work","readback-"+randomUUID());
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const read=async f=>(await fs.readFile(path.join(unpacked,f),"utf8")).replaceAll("\r","");
const archive=await inspectArchive(file);
const entries=archive.entries.filter(e=>!e.internal);
await extractArchive(file,unpacked);
const original=await directoryManifest(path.join(root,folder));
const unpackedFiles=await directoryManifest(unpacked);
assert.deepEqual(unpackedFiles,original);
assert.equal(entries.length,original.length);
const result=await map.inspect(path.relative(root,unpacked));
assert.equal(result.valid,true,JSON.stringify(result.issues));
const playerDoc=new PlayersDocument(await fs.readFile(path.join(unpacked,"MapInfo")));
assert.deepEqual(playerDoc.players.filter(p=>p.control==="User").map(p=>p.id),[1]);
assert.equal(playerDoc.players.find(p=>p.id===15).control,"Hostile");
const script=await read("MapScript.galaxy");
const xml=await read("Triggers");
const game=original.some(item=>item.file==="Objects");
if(game){
  const sourceDir=path.join(root,"src","galaxy");
  const names=(await fs.readdir(sourceDir)).filter(f=>f.endsWith(".galaxy")).sort();
  const source=(await Promise.all(names.map(n=>fs.readFile(path.join(sourceDir,n),"utf8")))).map(s=>s.trim()).join("\n\n").replaceAll("\r","");
  assert.ok(script.includes(source));
  const encoded=xml.match(/<ScriptCode>\n([\s\S]+?)\n +<\/ScriptCode>/)[1];
  assert.equal(normalizeCustomScriptLayout(xml).changedScriptBlocks,0);
  const decoded=encoded.split("\n").map(s=>s.slice(12)).join("\n").replaceAll("&quot;",'"').replaceAll("&apos;","'").replaceAll("&lt;","<").replaceAll("&gt;",">").replaceAll("&amp;","&");
  assert.equal(hash(decoded),hash(source),"Trigger block differs from game source");
  assert.equal(xml.match(/<InitFunc>AOH_Start<\/InitFunc>/g)?.length,1);
  assert.equal(script.match(/void InitMap\s*\(/g)?.length,1);
  const objects=await read("Objects");
  assert.equal(new PlacementDocument(objects).validate().filter(x=>x.severity==="error").length,0);
  for(const type of ["Marine","EngineeringBay","CommandCenter","SupplyDepot"]){
    assert.equal(objects.split('UnitType="'+type+'"').length,2);
  }
  assert.equal((await read("Base.SC2Data/GameData/AOH.xml")).trim(),(await fs.readFile(path.join(root,"src","GameData.xml"),"utf8")).replaceAll("\r","").trim());
} else {
  assert.match(script,/void InitMap \(\) \{ \}/);
}
console.log(JSON.stringify({name,bytes:(await fs.stat(file)).size,sha256:hash(await fs.readFile(file)),stormRevision:archive.stormRevision,entries:entries.length,componentBytesMatch:true,players:playerDoc.players.map(p=>[p.id,p.control,p.aiName]),scriptMatchesSourceAndTriggerBlock:game||"empty",editor:"separate",game:"separate"},null,2));
