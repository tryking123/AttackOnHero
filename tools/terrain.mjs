import path from "node:path";
import fs from "node:fs/promises";
import { mod, root } from "./sc2.mjs";

const { parseState } = await mod("modules/terrain/operations");
const { minimapTga } = await mod("modules/map/minimap");
const { PlacementDocument } = await mod("core/formats/placementDocument");
const { min, max, abs, hypot, floor, sin } = Math;
const size = 128;
const materials = ["Dirt", "DirtRough", "Rock", "GrassYellow", "GrassGreen", "Foliage", "Crops", "Concrete"];
const colors = [
  [197, 155, 98], [124, 85, 59], [109, 104, 90], [146, 147, 72],
  [75, 113, 67], [37, 73, 57], [175, 144, 67], [181, 184, 166]
];

const clamp = x => min(1, max(0, x));
function fade(x) {
  const t = clamp(x);
  return t*t*(3-2*t);
}
const inside = (d, limit, feather) => fade((limit - d) / feather + 0.5);
const mix = (a, b, t) => a + (b-a)*t;
function hash(x, y) {
  let n = Math.imul(x, 0x45d9f3b) ^ Math.imul(y, 0x17571f3) ^ 128371;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
function noise(x, y, period) {
  x /= period;
  y /= period;
  const i = floor(x), j = floor(y), u = fade(x-i);
  return mix(mix(hash(i,j), hash(i+1,j), u), mix(hash(i,j+1), hash(i+1,j+1), u), fade(y-j));
}

// The west road and its eastern counterpart meet in front of the command apron.
const route = [[49, 16], [54, 43], [51, 70], [60, 93], [64, 99]];
function roadX(y) {
  if (y < 16) return 49;
  for (let i = 1; i < route.length; i++) {
    const [x1,y1] = route[i-1], [x2,y2] = route[i];
    if (y <= y2) return mix(x1, x2, (y-y1)/(y2-y1));
  }
  return 64;
}
const twin = x => min(x, size-x);
const lane = (x,y) => hypot(twin(x)-roadX(y), max(0, 12-y, y-99));
const pad = (x,y) => hypot(twin(x)-40, y-61);
const apron = (x,y) => max(abs(x-64)-19, abs(y-104)-11, abs(x-64)+abs(y-104)-25);
function relief(x, y) {
  const edge = min(twin(x), twin(y));
  const rim = inside(edge + 3*sin((x+y)/7), 15, 21);
  const rise = fade((abs(x-64)-27)/21) + 0.6*rim;
  const clear = min(lane(x,y)-6, apron(x,y)-3, pad(x,y)-6, abs(y-61)-3);
  const slope = fade(clear/7);
  return 4 + slope * (0.15*(noise(x,y,8)-0.5) + rim*0.6
    + rise*(1.65*noise(x,y,14) + 0.45*noise(x,y,4) - 0.35));
}

// Half widths and lengths of surviving fields, with unequal planting rows.
const fields = [[29,36,8,13], [34,76,6,6], [99,82,8,11], [98,29,7,8], [64,37,4,9]];
const scars = [[46,31,2.5], [54,48,2.2], [73,41,3.4], [58,81,3], [77,72,2.7], [63,65,4]];
function paint(w, layer, strength) {
  if (strength <= 0) return;
  for (let i = 0; i < w.length; i++) w[i] *= 1-strength;
  w[layer] += strength;
}
function ground(x,y,w) {
  const a = noise(x,y,12), b = noise(x,y,4.5), c = noise(x,y,1.45), speck = noise(x,y,0.42);
  const detail = b*1.6 + c*0.75 + speck*0.5 - 1.425;
  const margin = min(twin(x), twin(y));
  w.fill(0);
  w[4] = 1;
  paint(w, 3, fade((a-0.3)*1.7 + detail*0.58));
  paint(w, 5, fade((0.45-b)*1.55 + (0.45-a)*0.8 + speck*0.18));
  paint(w, 1, fade((c-0.73)*2 + (b-0.6)*1.2) * 0.63);
  paint(w, 2, fade((17-margin)/8 + detail + a - 0.7));
  for (const [cx,cy,dx,dy] of fields) {
    const d = max(abs(x-cx)-dx, abs(y-cy)-dy);
    if (d > 2.5) continue;
    paint(w, 1, inside(d+detail*0.5, 0.7, 1.4) * 0.84);
    const row = 0.5 + 0.5*sin((x-cx)*4 + y*0.1);
    paint(w, 6, inside(d+detail, 0, 1.3) * (0.48 + 0.52*row) * (0.8 + 0.2*c));
  }
  // A narrow transverse supply track links the two recovery sites.
  const track = hypot(abs(y-61), max(0, abs(x-64)-24));
  paint(w, 0, 0.67*inside(track+detail, 2, 1.8));
  const d = lane(x,y), edge = d + detail*0.84;
  paint(w, 3, inside(edge, 5.9, 2.1) * 0.63);
  paint(w, 1, inside(edge, 4.8, 1.6));
  paint(w, 2, inside(abs(edge-4), 0.45, 1.1) * (0.33 + c*0.58));
  paint(w, 0, inside(edge, 3.7, 1.3) * (0.7 + 0.3*b));
  const rut = abs(d - 1.55 + 0.34*sin(y*0.5) + detail*0.28);
  paint(w, 1, inside(rut, 0.38, 0.65) * (0.75 - 0.6*c));
  paint(w, 3, inside(d, 0.7, 1) * fade((b-0.27)*2) * 0.47);
  const gate = hypot(twin(x)-49, y-16);
  paint(w, 1, inside(gate+detail, 6, 2.6));
  paint(w, 2, inside(abs(gate+detail-5.7), 0.72, 1.4) * 0.85);
  for (const [cx,cy,r] of scars) {
    const crater = hypot(x-cx, y-cy) + detail*0.72;
    paint(w, 2, inside(crater, r, 1.3) * 0.74);
    paint(w, 1, inside(crater, r-0.7, 1.2) * 0.87);
  }
  const bonus = pad(x,y);
  paint(w, 2, inside(bonus+detail*0.3, 4.7, 1.1));
  paint(w, 7, inside(bonus, 3.65, 0.5));
  paint(w, 4, inside(bonus, 2.75, 0.7));
  const deck = apron(x,y);
  const joint = min(abs((x+2)%6-3), abs((y+1)%6-3));
  paint(w, 2, inside(deck + detail*0.6, 1, 1.3));
  paint(w, 7, inside(deck+detail*0.18, 0, 0.48) * (0.93 + 0.07*c - 0.36*inside(joint, 0.14, 0.23)));
  if (deck < 0) {
    const stripe = abs(abs(x-64) - 5.7);
    paint(w, 2, inside(stripe, 0.54, 0.52) * 0.87);
    paint(w, 3, inside(stripe, 0.32, 0.28) * inside((y+x*0.4)%2, 1.05, 0.3));
    paint(w, 1, fade((detail-0.45)*2.1) * 0.77);
  }
}

function terraform(state) {
  const { heights, masks, sync, syncTextures, descriptor } = state;
  if (heights.width !== size+1 || heights.height !== size+1 ||
      materials.some((id,i) => descriptor.textures[i].id !== "Agria"+id)) {
    throw Error("Expected the 128x128 Agria foundation");
  }
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) {
    sync.setZ(x, y, heights.setZ(x, y, relief(x,y)));
  }
  const w = new Float64Array(8), totals = new Int32Array(8);
  for (let cy = 0; cy < size; cy++) for (let cx = 0; cx < size; cx++) {
    totals.fill(0);
    for (let y = cy*8; y < cy*8+8; y++) for (let x = cx*8; x < cx*8+8; x++) {
      ground((x+0.5)/8, (y+0.5)/8, w);
      masks.setWeights(x,y,w);
      for (let i = 0; i < 8; i++) totals[i] += masks.get(x,y,i);
    }
    // The engine stores a second, whole-cell material selector for game logic.
    syncTextures.set(cx, cy, totals.indexOf(max(...totals)));
  }
}

// Variation counts come from the Liberty model catalog. No model files are embedded.
const variants = {
  AgriaCrops:3, AgriaDebris:2, AgriaDebrisLarge:2, AgriaFoliage:6, AgriaTree:8,
  AgriaUnderbrush:4, AgriaShrub:9, Rock:11, RockSmall:11, RockLarge:24,
  RockFormationLarge:6, WindTurbine:1, ColonistHutBurntOut:8, ColonistSupplyCrate:9,
  WreckedCargoTruck:4, WreckedSandbags:3, Streetlight:4, BunkerWrecked:1, MarSaraTreeDead:6
};
function decorate() {
  const objects = [];
  let seed = 0;
  const random = () => hash(++seed, 247);
  const pick = list => list[floor(random()*list.length)];
  function place(catalogId, x, y, scale = 1, angle = random()*Math.PI*2, gap = 1.2) {
    x = Math.round(x*4)/4;
    y = Math.round(y*4)/4;
    if (min(twin(x),twin(y)) < 6 || lane(x,y) < 7.6 || pad(x,y) < 6.3 ||
        (abs(y-61) < 4 && abs(x-64) < 26) || apron(x,y) < 1.6) return;
    if (objects.some(o => hypot(x-o.position.x, y-o.position.y) < max(o.gap,gap))) return;
    const s = Math.round(scale*100)/100;
    objects.push({
      objectId: 100+objects.length, kind:"Doodad", catalogId, gap,
      variation:floor(random()*variants[catalogId]), rotation:Math.round(angle*1000)/1000,
      position:{x,y,z:0}, scale:{x:s,y:s,z:s}
    });
  }
  // Broken farmsteads, empty motor pool and a pair of ruined entry checkpoints.
  for (const [x,y,angle] of [[33,88,0.2],[93,45,1.9],[24,52,0.8],[101,98,4.85]]) {
    place("ColonistHutBurntOut",x,y,1,angle,3.5);
    place("WindTurbine",x-5,y+3,0.92,angle,2);
    place("WreckedCargoTruck",x+5,y-2,0.91,angle+0.8,3);
    place("MarSaraTreeDead",x+2,y+4,1.05);
    place("AgriaDebrisLarge",x-4,y-1);
  }
  for (const side of [1,-1]) {
    const at = d => 64 + side*d;
    place("Streetlight",at(14),90,1,1.57);
    place("Streetlight",at(21),106,1,1.57);
    place("WreckedSandbags",at(17),91,1,0);
    place("WreckedSandbags",at(19),91,1,0);
    place("ColonistSupplyCrate",at(22),103);
    place("ColonistSupplyCrate",at(23),104.5);
    place("BunkerWrecked",at(25),18,1,0,3.6);
    place("MarSaraTreeDead",at(26),23);
    place("RockLarge",at(6),14,1.15,undefined,2.6);
    place("Streetlight",at(28),67,0.85,1.57);
    place("WreckedSandbags",at(29),56,0.92,0.6);
  }
  for (const [cx,cy,dx,dy] of fields) {
    for (let i = -dx+1; i < dx; i += 3) for (let j = -dy+1; j < dy; j += 3) {
      if (random() > 0.35) place("AgriaCrops",cx+i,cy+j,0.72+random()*0.15,0);
    }
  }
  for (let i = 0; i < 74; i++) {
    const x = 8 + 112*random(), y = 8 + 112*random();
    if (twin(x) > 42 && twin(y) > 18) continue;
    const rocky = random() < 0.39;
    place(rocky ? "RockFormationLarge" : "AgriaTree", x, y, 0.73+random()*0.4, undefined, rocky ? 3.1 : 2);
    const group = rocky ? ["RockLarge","Rock","RockSmall","AgriaUnderbrush"] :
      ["AgriaTree","AgriaTree","AgriaFoliage","AgriaShrub","AgriaUnderbrush"];
    for (let j = 0; j < 8; j++) {
      place(pick(group), x+random()*9-4.5, y+random()*9-4.5, 0.65+random()*0.48);
    }
  }
  for (let i = 0; i < 170; i++) {
    const y = 10+random()*81, x = roadX(y) + (random() < 0.5 ? 1 : -1)*(7.7+random()*4.8);
    const id = pick(["AgriaDebris","AgriaShrub","AgriaUnderbrush","RockSmall","AgriaFoliage"]);
    place(id,random() < 0.5 ? x : size-x,y,0.58+random()*0.35);
  }
  return objects;
}

// North-up thumbnail, shaded directly from the generated surfaces and silhouettes.
function overview({ masks, heights }, objects) {
  const n = 384, rgb = new Uint8ClampedArray(n*n*3);
  const pixel = (x,y) => ((n-y-1)*n+x)*3;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i+0.5)/3, y = (j+0.5)/3, offset = pixel(i,j);
    const weights = masks.weights(floor(x*8),floor(y*8));
    const low = heights.sample({x:max(x-0.8,0),y:min(y+0.8,size)}).height;
    const high = heights.sample({x:min(x+0.8,size),y:max(y-0.8,0)}).height;
    const light = (1 + 0.49*(high-low) + 0.12*(hash(i,j)-0.5)) *
      (0.67 + 0.33*fade(min(twin(x),twin(y))/16));
    for (let c = 0; c < 3; c++) {
      rgb[offset+c] = weights.reduce((v,w,k) => v + w*colors[k][c],0)*light/15;
    }
  }
  function stamp(x,y,r,color,alpha=1,diamond=false) {
    for (let i = floor(3*(x-r)); i <= 3*(x+r); i++) for (let j = floor(3*(y-r)); j <= 3*(y+r); j++) {
      const dx = i+0.5-3*x, dy = j+0.5-3*y;
      const t = alpha * inside(diamond ? abs(dx)+abs(dy) : hypot(dx,dy),r*3,1.5);
      for (let c = 0; c < 3; c++) {
        const index = pixel(i,j)+c;
        rgb[index] = mix(rgb[index],color[c],t);
      }
    }
  }
  for (const {catalogId:id, position:{x,y}, scale, rotation} of objects) {
    if (id === "AgriaCrops") {
      for (let k = -1; k <= 1; k++) {
        stamp(x,y+k*0.65,0.48,[97,88,39],0.64);
        stamp(x-0.18,y+k*0.65+0.17,0.33,[229,187,92],0.94);
      }
      continue;
    }
    const tree = id === "AgriaTree", bush = /Shrub|Underbrush|Foliage/.test(id);
    const ruin = /Hut|WreckedCargo|Bunker/.test(id);
    const r = (tree ? 2.1 : ruin || id === "RockFormationLarge" ? 1.95 : 0.86) * scale.x;
    stamp(x+0.42,y-0.51,r+0.34,[12,29,30],0.52);
    if (ruin) {
      stamp(x,y,r*1.38,[52,47,40],0.86,true);
      stamp(x,y,r*1.14,[183,133,95],0.81,true);
      stamp(x+0.25,y-0.2,r*0.76,[59,50,42],0.87,true);
    } else if (id === "WindTurbine") {
      for (let k = 0; k < 3; k++) {
        const a = rotation + k*2*Math.PI/3;
        for (let d = 0; d < 2.3; d += 0.27) {
          stamp(x+d*Math.cos(a),y+d*sin(a),0.29,[217,208,174]);
        }
      }
    } else if (tree || bush) {
      stamp(x,y,r,[29,60,41],0.9);
      for (let k = 0; k < 5; k++) {
        const a = rotation + k*2*Math.PI/5;
        stamp(x+r*(0.48*Math.cos(a)-0.12),y+r*(0.48*sin(a)+0.1),
          0.5*r,[64+9*k,95+7*k,52],0.62);
      }
    } else {
      stamp(x,y,r,[104,97,79],0.88,true);
      stamp(x-0.25*r,y+0.27*r,0.64*r,[165,151,112],0.74,true);
    }
  }
  for (const x of [40,88]) {
    stamp(x,61,2.6,[25,60,54],1,true);
    stamp(x,61,1.7,[115,240,182],1,true);
  }
  for (const x of [49,79]) {
    stamp(x,16,3.4,[52,31,31],1,true);
    stamp(x,16,2.6,[230,80,46],1,true);
    stamp(x,16,1.45,[77,34,26],1,true);
  }
  stamp(64,106,4.2,[21,47,60],1,true);
  stamp(64,106,3.3,[99,198,239],1,true);
  stamp(64,106,1.9,[28,76,109],1,true);
  return minimapTga(rgb,n,n);
}

/** Paint a fresh copy of the base components before player objects are placed. */
export async function paintTerrain(dir) {
  if (!path.isAbsolute(dir) || path.resolve(dir) === path.resolve(root,"maps/AOH_Foundation")) {
    throw Error("Paint a fresh absolute component directory");
  }
  const source = new Map();
  const files = ["t3HeightMap","t3TextureMasks","t3SyncHeightMap","t3SyncTextureInfo"];
  for (const name of ["t3Terrain.xml", ...files]) source.set(name, await fs.readFile(path.join(dir,name)));
  const state = parseState(source);
  terraform(state);
  const props = decorate(), placements = PlacementDocument.create();
  placements.addMany(props);
  const errors = placements.validate().filter(e => e.severity === "error");
  if (errors.length) throw Error(JSON.stringify(errors.slice(0,5)));
  const image = overview(state,props);
  await fs.writeFile(path.join(dir,"Objects"), placements.source, {flag:"wx"});
  for (const name of files) await fs.writeFile(path.join(dir,name), source.get(name));
  await fs.writeFile(path.join(dir,"Minimap.tga"),image);
  return {doodads:props.length, lastId:props.at(-1).objectId};
}
