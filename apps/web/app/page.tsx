'use client';

/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useState } from 'react';

type Champion = {
  championId: number;
  name: string;
  slug: string;
  riotId: string;
  imageUrl: string;
};

type Augment = {
  id: string;
  name: string;
  tier: string;
};

type ApiList<T> = {
  data: T[];
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';

export default function HomePage() {
  const [champions, setChampions] = useState<Champion[]>([]);
  const [augments, setAugments] = useState<Augment[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');

  const searchResults = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) {
      return [];
    }

    return champions
      .filter((champion) => {
        return (
          champion.name.toLowerCase().includes(value) ||
          champion.slug.includes(value) ||
          champion.riotId.toLowerCase().includes(value)
        );
      })
      .slice(0, 8);
  }, [champions, search]);

  useEffect(() => {
    async function loadLandingData() {
      setIsLoading(true);

      const [championsResponse, augmentsResponse] = await Promise.all([
        fetch(`${API_URL}/champions`),
        fetch(`${API_URL}/augments`)
      ]);
      const [championsPayload, augmentsPayload] = (await Promise.all([
        championsResponse.json(),
        augmentsResponse.json()
      ])) as [ApiList<Champion>, ApiList<Augment>];

      setChampions(championsPayload.data);
      setAugments(augmentsPayload.data);
      setIsLoading(false);
    }

    loadLandingData().catch((error) => {
      setMessage(error instanceof Error ? error.message : 'Unable to load landing data.');
      setIsLoading(false);
    });
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const champion = searchResults[0];

    if (champion) {
      window.location.href = `/champions/${champion.slug}`;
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
          <Link href="/#augments">Augments</Link>
        </div>
        <span className="api-pill">{isLoading ? 'Loading API' : 'API connected'}</span>
      </nav>

      <section className="hero landing-hero" id="home">
        <div className="hero-content single-column">
          <div className="hero-copy-block">
            <p className="eyebrow">Community builds for Mayhem ARAM</p>
            <h1>Welcome to Mayhem Meta Builds</h1>
            <p className="hero-copy">
              Search for a champion to browse user-created Mayhem builds and share your own setup.
            </p>
            <form className="search-box" onSubmit={submitSearch}>
              <input
                aria-label="Search champion"
                placeholder="Type champion name, for example Aatrox"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button type="submit">Search</button>
            </form>
            {message ? <p className="form-message">{message}</p> : null}
            <div className="search-results">
              {searchResults.map((champion) => (
                <Link key={champion.championId} href={`/champions/${champion.slug}`}>
                  <img alt="" src={champion.imageUrl} />
                  <span>{champion.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell landing-tierlist" id="augments">
        <div className="section-heading">
          <p className="eyebrow">Coming next</p>
          <h2>Augment Tierlist</h2>
        </div>
        <div className="tierlist">
          {['S', 'A', 'B'].map((tier) => (
            <div className="tier-row" key={tier}>
              <strong>{tier}</strong>
              <div>
                {augments
                  .filter((_, index) => index % 3 === (tier === 'S' ? 0 : tier === 'A' ? 1 : 2))
                  .map((augment) => (
                    <span key={augment.id}>{augment.name}</span>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
