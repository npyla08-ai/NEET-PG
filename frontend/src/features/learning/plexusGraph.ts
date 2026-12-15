/** Connectivity only. Coordinates are an original schematic layout, not patient anatomy. */
const trunkIds = ['upper', 'middle', 'lower'] as const;
type TrunkId = (typeof trunkIds)[number];
const trunkLabel: Record<TrunkId, string> = {
  upper: 'Superior trunk',
  middle: 'Middle trunk',
  lower: 'Inferior trunk',
};

export type PlexusNode = { id: string; label: string; group: string; x: number; y: number; z: number };
export const plexusNodes: PlexusNode[] = [
  ...['C5','C6','C7','C8','T1'].map((id, i) => ({ id, label: id, group: 'Roots', x: 50, y: 65 + i * 80, z: 0 })),
  { id:'upper', label:trunkLabel.upper, group:'Trunks', x:205,y:105,z:0 },
  { id:'middle', label:trunkLabel.middle, group:'Trunks', x:205,y:225,z:0 },
  { id:'lower', label:trunkLabel.lower, group:'Trunks', x:205,y:345,z:0 },
  ...trunkIds.flatMap((trunk, i) => [
    { id:`${trunk}-a`,label:`${trunkLabel[trunk]} anterior division`,group:'Divisions',x:360,y:80+i*120,z:60 },
    { id:`${trunk}-p`,label:`${trunkLabel[trunk]} posterior division`,group:'Divisions',x:360,y:130+i*120,z:-60 },
  ]),
  { id:'lateral',label:'Lateral cord',group:'Cords',x:520,y:110,z:50 },
  { id:'posterior',label:'Posterior cord',group:'Cords',x:520,y:225,z:-70 },
  { id:'medial',label:'Medial cord',group:'Cords',x:520,y:345,z:40 },
  ...['Musculocutaneous','Axillary','Radial','Median','Ulnar'].map((label, i) => ({ id:label.toLowerCase(),label,group:'Branches',x:700,y:50+i*90,z:0 })),
];
export const plexusEdges: [string,string][] = [
  ['C5','upper'],['C6','upper'],['C7','middle'],['C8','lower'],['T1','lower'],
  ...trunkIds.flatMap(trunk => [[trunk,`${trunk}-a`],[trunk,`${trunk}-p`]] as [string,string][]),
  ['upper-a','lateral'],['middle-a','lateral'],['lower-a','medial'],
  ['upper-p','posterior'],['middle-p','posterior'],['lower-p','posterior'],
  ['lateral','musculocutaneous'],['lateral','median'],['medial','median'],['medial','ulnar'],['posterior','axillary'],['posterior','radial'],
];
export function upstreamPath(id: string) {
  // Includes `id` itself plus all ancestors; iterate until convergence.
  const nodes = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [from, to] of plexusEdges) {
      if (nodes.has(to) && !nodes.has(from)) {
        nodes.add(from);
        changed = true;
      }
    }
  }
  return nodes;
}
