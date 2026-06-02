'use client';

/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

type Champion = {
  championId: number;
  name: string;
  slug: string;
  title: string;
  tags: string[];
  imageUrl: string;
};

type Item = {
  itemId: number;
  name: string;
  imageUrl: string;
};

type Augment = {
  id: string;
  name: string;
};

type SummonerSpell = {
  riotId: string;
  name: string;
};

type Build = {
  id: string;
  title: string;
  authorName: string;
  itemIds: number[];
  augmentIds: string[];
  summonerSpellIds: string[];
  description: string;
  score: number;
  commentsCount: number;
  createdAt: string;
};

type ApiList<T> = {
  data: T[];
};

type ApiSingle<T> = {
  data: T;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

export default function ChampionPage({ params }: { params: { slug: string } }) {
  const [champion, setChampion] = useState<Champion | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [augments, setAugments] = useState<Augment[]>([]);
  const [spells, setSpells] = useState<SummonerSpell[]>([]);
  const [builds, setBuilds] = useState<Build[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');

  const itemMap = useMemo(() => new Map(items.map((item) => [item.itemId, item])), [items]);
  const augmentMap = useMemo(() => new Map(augments.map((augment) => [augment.id, augment])), [augments]);
  const spellMap = useMemo(() => new Map(spells.map((spell) => [spell.riotId, spell])), [spells]);

  useEffect(() => {
    async function loadChampionPage() {
      setIsLoading(true);

      const [championResponse, buildsResponse, itemsResponse, augmentsResponse, spellsResponse] = await Promise.all([
        fetch(`${API_URL}/champions/${params.slug}`),
        fetch(`${API_URL}/champions/${params.slug}/builds`),
        fetch(`${API_URL}/items`),
        fetch(`${API_URL}/augments`),
        fetch(`${API_URL}/summoner-spells`)
      ]);

      if (!championResponse.ok) {
        throw new Error('Champion not found.');
      }

      const [championPayload, buildsPayload, itemsPayload, augmentsPayload, spellsPayload] = (await Promise.all([
        championResponse.json(),
        buildsResponse.json(),
        itemsResponse.json(),
        augmentsResponse.json(),
        spellsResponse.json()
      ])) as [ApiSingle<Champion>, ApiList<Build>, ApiList<Item>, ApiList<Augment>, ApiList<SummonerSpell>];

      setChampion(championPayload.data);
      setBuilds(buildsPayload.data);
      setItems(itemsPayload.data);
      setAugments(augmentsPayload.data);
      setSpells(spellsPayload.data);
      setIsLoading(false);
    }

    loadChampionPage().catch((error) => {
      setMessage(error instanceof Error ? error.message : 'Unable to load champion builds.');
      setIsLoading(false);
    });
  }, [params.slug]);

  async function voteBuild(buildId: string, value: 1 | -1) {
    const response = await fetch(`${API_URL}/builds/${buildId}/vote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        value,
        voterId: 'web-demo-user'
      })
    });
    const payload = (await response.json()) as { data?: Build };

    if (payload.data) {
      setBuilds((current) => current.map((build) => (build.id === buildId ? payload.data! : build)));
    }
  }

  return (
    <main>
      <nav className="navbar">
        <Link className="brand" href="/">
          Mayhem Meta Builds
        </Link>
        <div className="nav-links">
          <Link href="/">Home</Link>
          <Link href={`/champions/${params.slug}`}>Builds</Link>
        </div>
        <span className="api-pill">{isLoading ? 'Loading API' : 'API connected'}</span>
      </nav>

      <section className="section-shell champion-detail">
        <div className="champion-heading-card">
          {champion ? <img alt="" src={champion.imageUrl} /> : null}
          <div>
            <p className="eyebrow">Champion builds</p>
            <h1>{champion?.name ?? params.slug}</h1>
            <p>{champion?.title ?? message}</p>
            <div className="pill-row">
              {champion?.tags.map((tag) => <span key={tag}>{tag}</span>)}
            </div>
          </div>
        </div>

        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow">Best Builds</p>
            <h2>{champion ? `${champion.name} Best Builds` : 'Best Builds'}</h2>
          </div>
          <Link className="primary-link" href={`/champions/${params.slug}/create-build`}>
            Create Build
          </Link>
        </div>

        <div className="build-feed">
          {builds.length === 0 ? (
            <article className="top-build empty-state">No builds posted for this champion yet.</article>
          ) : (
            <div className="build-list">
              {builds.map((build) => (
                <article className="build-card" key={build.id}>
                  <div className="vote-column">
                    <button onClick={() => voteBuild(build.id, 1)} type="button">
                      ^
                    </button>
                    <strong>{build.score}</strong>
                    <button onClick={() => voteBuild(build.id, -1)} type="button">
                      v
                    </button>
                  </div>
                  <div className="build-content">
                    <div className="build-meta">
                      <span>{build.authorName}</span>
                      <span>{formatDate(build.createdAt)}</span>
                      <span>{build.commentsCount} comments</span>
                    </div>
                    <h3>{build.title}</h3>
                    <p>{build.description}</p>
                    <div className="asset-row">
                      {build.itemIds.map((itemId) => {
                        const item = itemMap.get(itemId);
                        return item ? <img alt={item.name} key={itemId} src={item.imageUrl} title={item.name} /> : null;
                      })}
                    </div>
                    <div className="pill-row">
                      {build.augmentIds.map((augmentId) => (
                        <span key={augmentId}>{augmentMap.get(augmentId)?.name ?? augmentId}</span>
                      ))}
                      {build.summonerSpellIds.map((spellId) => (
                        <span key={spellId}>{spellMap.get(spellId)?.name ?? spellId}</span>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
