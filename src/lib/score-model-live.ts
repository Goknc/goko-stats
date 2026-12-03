// src/lib/score-model-live.ts
// Eğitilmiş skor modelini sitede çalıştırır (model: src/lib/score-model.json, eğitim: scripts/train-score-model.ts --save).
// Takım ve oyuncu durumları bütün bitmiş maçlar tarih sırasıyla oynatılarak çıkar; maç gününün başına kadarki durum
// gün bazında önbellekte tutulur (bugünün bütün maçları aynı durumu paylaşır, geçmiş maç kendi gününden öncesini görür).
//
// İki takımın da ilk 11'i biliniyorsa (kesin, BSD tahmini ya da bizim tahminimiz) genel model ile kadro uzmanı
// modelin beklenen gollerinin geometrik ortalaması kullanılır (testte en iyi sonuç bu çıktı); değilse genel model.
import saved from "./score-model.json";
import { cached } from "./ttl-cache";
import { canonicalLeagueId } from "./engine/leagues";
import { FeatureState, FEATURE_NAMES, predictDixonColes, predictLambda, type SavedScoreModel, type Starters } from "./engine/score-model";
import type { Prediction } from "./engine/poisson";
import { loadPlayedMatches } from "./score-model-data";

const model = saved as SavedScoreModel;
const STATE_TTL_MS = 30 * 60 * 1000;
const PLAYER_DAYS = 540; // oyuncu durumu için okunan geçmiş (azalan ağırlıklı; daha eskisi neredeyse etkisiz)
export const TRAINED_MIN_GAMES = 5; // eğitimdeki gibi: iki takımın da en az bu kadar maçı olmalı

export const trainedModelInfo = { trainedAt: model.trainedAt, trainedOn: model.trainedOn, squadTrainedOn: model.squad?.trainedOn ?? 0 };

// İstanbul saatine göre gün anahtarı ve günün başlangıcı
function dayStart(date: Date): { key: string; start: Date } {
  const key = new Date(date.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
  return { key, start: new Date(`${key}T00:00:00+03:00`) };
}

async function stateBefore(start: Date): Promise<FeatureState> {
  const matches = await loadPlayedMatches(start, new Date(start.getTime() - PLAYER_DAYS * 86_400_000));
  const state = new FeatureState();
  for (const m of matches) state.update(m);
  return state;
}

// Maç gününün başına kadarki takım ve oyuncu durumu (oyuncu tahminleri de bunu kullanır)
export function modelStateFor(date: Date): Promise<FeatureState> {
  const { key, start } = dayStart(date);
  return cached(`score-state:${key}`, STATE_TTL_MS, () => stateBefore(start));
}

export interface TrainedPrediction {
  prediction: Prediction;
  homeGames: number;
  awayGames: number;
  squadAware: boolean; // ilk 11'ler hesaba katıldı mı
  squad: { home: { attack: number; known: boolean }; away: { attack: number; known: boolean } };
}

// Takımlardan birinin yeterli maçı yoksa null (çağıran eski modele döner)
export async function trainedPredict(
  m: { homeTeamId: number; awayTeamId: number; leagueId: number; eventDate: Date },
  starters?: Starters,
): Promise<TrainedPrediction | null> {
  const state = await modelStateFor(m.eventDate);
  const homeGames = state.gamesOf(m.homeTeamId);
  const awayGames = state.gamesOf(m.awayTeamId);
  if (homeGames < TRAINED_MIN_GAMES || awayGames < TRAINED_MIN_GAMES) return null;
  const f = state.features({ ...m, leagueId: canonicalLeagueId(m.leagueId) }, starters);
  let lh = predictLambda(model.model, f.home);
  let la = predictLambda(model.model, f.away);
  let rho = model.rho;
  const known = !!model.squad && f.squadKnown;
  if (known && model.squad) {
    lh = Math.sqrt(lh * predictLambda(model.squad.model, f.home));
    la = Math.sqrt(la * predictLambda(model.squad.model, f.away));
    rho = (rho + model.squad.rho) / 2;
  }
  const ATT = FEATURE_NAMES.indexOf("kadroHücum");
  const ownKnown = (s: number[] | null | undefined, teamId: number) => !!s && state.squad.squadFeatures(teamId, s).known === 1;
  return {
    prediction: predictDixonColes(lh, la, rho),
    homeGames,
    awayGames,
    squadAware: !!known,
    squad: {
      home: { attack: f.home[ATT], known: ownKnown(starters?.home, m.homeTeamId) },
      away: { attack: f.away[ATT], known: ownKnown(starters?.away, m.awayTeamId) },
    },
  };
}
