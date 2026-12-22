// Fabrique des missions (charge Three.js : à n'importer que depuis l'écran de combat).
import { infoVille } from '../campagne/moteur';
import type { Phase } from '../campagne/types';
import type { DefinitionMission } from './moteur/mission';
import { missionQG } from './missions/ouagaQG';
import { missionAeroport } from './missions/ouagaAeroport';
import { missionRapide } from './missions/rapide';
import { missionEntrainement } from './missions/entrainement';
import type { ModeCombat } from './modes';

const FABRIQUES: Record<string, Partial<Record<Phase, () => DefinitionMission>>> = {
  ouagadougou: { phase1: missionQG, phase2: missionAeroport },
};

export function creerMission(mode: ModeCombat): DefinitionMission | null {
  if (mode.genre === 'entrainement') return missionEntrainement();
  if (mode.genre === 'rapide') return missionRapide(mode.config);
  const f = FABRIQUES[mode.ville]?.[mode.phase];
  if (!f) return null;
  const def = f();
  // le titre et le lieu viennent de la campagne (une seule source)
  const m = infoVille(mode.ville).ville.missions[mode.phase];
  return { ...def, titre: m.titre, lieu: `${m.lieu}, ${infoVille(mode.ville).ville.nom}` };
}

