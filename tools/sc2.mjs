import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs/promises";
export const root = fileURLToPath(new URL("../", import.meta.url));
export const sdk = path.resolve(process.env.SC2_MCP_HOME || path.join(root, "../.local/SC2EditorMCP"));
export const mod = name => import(pathToFileURL(path.join(sdk, "dist", name + ".js")));
const { Workspace } = await mod("core/workspace");
const { CascWorkspace } = await mod("modules/casc/workspace");
const { DocumentWorkspace } = await mod("modules/document/workspace");
const { MapWorkspace } = await mod("modules/map/workspace");
export const ws = new Workspace(root);
export const casc = new CascWorkspace(root);
export const doc = new DocumentWorkspace(ws, casc);
export const map = new MapWorkspace(ws);
export const spec = JSON.parse(await fs.readFile(path.join(root,"src/foundation.json"),"utf8"));
export function version(label) {
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(label || "")) throw Error("Use a fresh build name");
  return label;
}
export async function pack(dir, name) {
  const file = "dist/" + version(name) + ".SC2Map";
  if (await fs.stat(path.join(root,file)).catch(()=>null)) throw Error("Target already exists");
  await fs.mkdir(path.join(root, "dist"), {recursive:true});
  const receipt = await map.export(dir, file, false, false);
  console.log(JSON.stringify(receipt).slice(0,1150));
  return receipt;
}
