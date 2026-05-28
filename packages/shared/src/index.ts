export type ChampionStats = {
  championId: number;
  queueId: number;
  patch: string | null;
  gamesPlayed: number;
  wins: number;
  winRate: number | null;
  avgKills: number | null;
  avgDeaths: number | null;
  avgAssists: number | null;
};

export type Champion = {
  championId: number;
  name: string;
  slug: string;
};
