// Ce que le bilan de mission transmet à l'écran de repos à la base :
// le résumé de la mission qui vient de se terminer et l'écran où continuer ensuite.

export interface ResumeMission {
  titre: string;
  eliminations: number;
  captures: number;
  precision: number;
  etoiles: number;
  xp: number;
  duree: number;
  villeLiberee: boolean;
}

let resume: ResumeMission | null = null;
let suite: { nom: string; param?: string } = { nom: 'menu' };

export function preparerRepos(r: ResumeMission, destination: { nom: string; param?: string }) {
  resume = r;
  suite = destination;
}

export const derniereMission = () => resume;
export const suiteApresRepos = () => suite;
