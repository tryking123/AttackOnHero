import { map, root, mod, version, pack } from "./sc2.mjs";
import { paintTerrain } from "./terrain.mjs";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
const {serializeAstElement} = await mod("modules/trigger/ast/codec");
const {normalizeCustomScriptLayout} = await mod("modules/trigger/scriptLayout");
const {PlacementDocument} = await mod("core/formats/placementDocument");
const {PlayersDocument} = await mod("modules/settings/players");
const name = version(process.argv[2]);
const source = "maps/" + version(process.argv[3] || "AOH_Foundation");
const target = "maps/" + name;
const out = path.join(root,target);
const get = f => fs.readFile(path.join(root,f),"utf8");
const put = (f,s) => fs.writeFile(path.join(out,f),s.replace(/\r?\n/g,"\r\n"));
const base = await get(source + "/MapScript.galaxy");
if(!/void InitMap \(\) \{ \}/.test(base) || await fs.stat(path.join(root,source,"Objects")).catch(()=>null)) throw Error("Expected a clean foundation");
if(await fs.stat(path.join(root,"dist",name+".SC2Map")).catch(()=>null)) throw Error("Use a new name");
await map.clone(source,target,false);
const infoPath = path.join(out, "MapInfo");
const slots = new PlayersDocument(await fs.readFile(infoPath));
const info = slots.patchMany([
  {op:"player.set",playerId:1,patch:{aiName:"Terr",color:2}},
  {op:"player.set",playerId:15,patch:{aiName:"Zerg",color:1}}
]);
await fs.writeFile(infoPath, info);
console.log("Terrain",await paintTerrain(out));
const units = [
  [1,"CommandCenter",64.5,106.5,1], [2,"EngineeringBay",55.5,103.5,1],
  [3,"SupplyDepot",75,103,1], [4,"Marine",62,98,1],
  [5,"Beacon_TerranSmall",40,61,0], [6,"Beacon_TerranSmall",88,61,0],
  [7,"Beacon_ZergSmall",49,16,0], [8,"Beacon_ZergSmall",79,16,0]
];
const objects = await get(target+"/Objects");
const xml=units.map(([id,kind,x,y,owner]) =>
  '    <ObjectUnit Id="'+id+'" Position="'+x+','+y+',0" UnitType="'+kind+'" Player="'+owner+'" Rotation="4.712389"/>').join("\n");
const placed=objects.replace("</PlacedObjects>",xml+"\n</PlacedObjects>");
const errors=new PlacementDocument(placed).validate().filter(e=>e.severity==="error");
if(errors.length) throw Error(JSON.stringify(errors.slice(0,4)));
await put("Objects",placed);
const modules = (await fs.readdir(path.join(root,"src/galaxy"))).filter(f=>f.endsWith(".galaxy")).sort();
const code=(await Promise.all(modules.map(f=>get("src/galaxy/"+f)))).map(x=>x.trim()).join("\n\n").replaceAll("\r","");
const id="A0010001";
const block=serializeAstElement({type:"CustomScript",id,identifier:"AttackOnHero",scriptCode:code,initFunc:"AOH_Start"})
  .split("\n").map((row,i,rows)=>(i===0||i===rows.length-1?"    ":"  ")+row).join("\n");
const triggerXml='<?xml version="1.0" encoding="utf-8"?>\n<TriggerData>\n    <Root>\n        <Item Type="CustomScript" Id="'+id+'"/>\n    </Root>\n'+block+'\n</TriggerData>\n';
await put("Triggers",normalizeCustomScriptLayout(triggerXml).xml);
await put("MapScript.galaxy",'include "TriggerLibs/NativeLib"\n\n'+code+'\n\nvoid InitMap () {\n    libNtve_InitLib();\n    AOH_Start();\n}\n');
await fs.mkdir(path.join(out,"Base.SC2Data/GameData"),{recursive:true});
await put("Base.SC2Data/GameData.xml",'<?xml version="1.0" encoding="utf-8"?>\n<Includes>\n    <Catalog path="GameData/AOH.xml"/>\n</Includes>\n');
await put("Base.SC2Data/GameData/AOH.xml",await get("src/GameData.xml"));
for(const locale of ["zhCN","enUS"]){
  const folder=locale+".SC2Data/LocalizedData/";
  const desc=locale==="zhCN"?"守住农场北侧的指挥中心，抵挡双路虫群的 36 波进攻。":"Hold the northern command center against 36 waves on two lanes.";
  const titles=locale==="zhCN"?["铁隼","升级房","维修站","前线指挥中心"]:["Kestrel","Armory","Aid Station","Frontier HQ"];
  let strings=await get(source+"/"+folder+"GameStrings.txt");
  strings=strings.replace(/DocInfo\/Desc(Short|Long)=/g,"$&"+desc);
  for(const [i,type] of ["Marine","EngineeringBay","SupplyDepot","CommandCenter"].entries()) strings+="Unit/Name/"+type+"="+titles[i]+"\n";
  await put(folder+"GameStrings.txt",strings);
  await put(folder+"TriggerStrings.txt","CustomScript/Name/"+id+"=Attack On Hero\n");
}
console.log("Load", (await map.prepareEditor(target,false)).editorLoad);
const receipt = await pack(target,name);
const digest=createHash("sha256").update(await fs.readFile(path.join(root,"dist",name+".SC2Map"))).digest("hex");
console.log("Map",name,digest,receipt.verification.entryCount,receipt.verification.reopened);
