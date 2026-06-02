'use client';

/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useMemo, useState } from 'react';

type Champion = {
  championId: number;
  name: string;
  slug: string;
  title: string;
  imageUrl: string;
  tags: string[];
};

type Item = {
  itemId: number;
  name: string;
  description: string;
  plaintext: string;
  imageUrl: string;
  gold?: {
    total: number;
    base: number;
    sell: number;
    purchasable: boolean;
  };
  tags: string[];
  maps?: Record<string, boolean>;
  inStore?: boolean;
};

type Augment = {
  id: string;
  name: string;
};

type SummonerSpell = {
  riotId: string;
  name: string;
  imageUrl: string;
  modes: string[];
};

type ApiList<T> = {
  data: T[];
};

type ApiSingle<T> = {
  data: T;
};

type ItemCategory = 'All' | 'Marksman' | 'Mage' | 'Tank' | 'Fighter' | 'Assassin' | 'Support' | 'Boots';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';
const ARAM_MAP_ID = '12';
const ITEM_CATEGORIES: ItemCategory[] = ['All', 'Marksman', 'Mage', 'Tank', 'Fighter', 'Assassin', 'Support', 'Boots'];
const ITEM_SLOT_LABELS = ['1st item', '2nd item', '3rd item', '4th item', '5th item', '6th item'];
const MARKSMAN_DENY_NAMES = new Set([
  'ardent censer',
  'bandlepipes',
  'redemption',
  'moonstone renewer',
  "mikael's blessing",
  'locket of the iron solari',
  'imperial mandate',
  'staff of flowing water',
  'echoes of helia',
  'golden spatula',
  'dawncore',
  "shurelya's battlesong",
  "knight's vow",
  "zeke's convergence"
]);

function toggleValue<T>(values: T[], value: T, max: number) {
  if (values.includes(value)) {
    return values.filter((entry) => entry !== value);
  }

  return [...values, value].slice(-max);
}

function cleanDescription(value: string) {
  return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeItemName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isValidAramItem(item: Item) {
  return (
    item.maps?.[ARAM_MAP_ID] === true &&
    item.inStore !== false &&
    Boolean(item.gold) &&
    Number(item.gold?.total) > 0
  );
}

function dedupeItems(items: Item[]) {
  const seenIds = new Set<number>();
  const seenNames = new Set<string>();

  return items.filter((item) => {
    const normalizedName = normalizeItemName(item.name);

    if (seenIds.has(item.itemId) || seenNames.has(normalizedName)) {
      return false;
    }

    seenIds.add(item.itemId);
    seenNames.add(normalizedName);

    return true;
  });
}

function sortItemsByPrice(items: Item[]) {
  return [...items].sort((a, b) => {
    const priceA = a.gold?.total ?? 0;
    const priceB = b.gold?.total ?? 0;

    return priceA - priceB || a.name.localeCompare(b.name);
  });
}

function getItemCategory(item: Item): ItemCategory | 'Other' {
  const tags = new Set(item.tags);
  const normalizedTags = new Set(item.tags.map((tag) => tag.toLowerCase()));
  const name = normalizeItemName(item.name);
  const description = cleanDescription(`${item.description ?? ''} ${item.plaintext ?? ''}`).toLowerCase();
  const hasTag = (tag: string) => tags.has(tag) || normalizedTags.has(tag.toLowerCase());
  const hasAnyTag = (tagList: string[]) => tagList.some((tag) => hasTag(tag));
  const isBoots = hasTag('Boots') || name.includes('boots');
  const isSupport =
    hasAnyTag(['ManaRegen', 'Heal', 'NonbootsMovement']) ||
    description.includes('heal and shield') ||
    description.includes('shield and heal') ||
    description.includes('heal, shield') ||
    description.includes('support') ||
    name.includes('ardent censer') ||
    name.includes('bandlepipes') ||
    name.includes('redemption') ||
    name.includes('moonstone') ||
    name.includes('mikael') ||
    name.includes('locket') ||
    name.includes('imperial mandate') ||
    name.includes('staff of flowing water') ||
    name.includes('echoes of helia') ||
    name.includes('dawncore') ||
    name.includes("shurelya");
  const isMage =
    hasTag('SpellDamage') &&
    !hasTag('Damage') &&
    !hasTag('CriticalStrike') &&
    !hasTag('AttackSpeed') &&
    !hasTag('LifeSteal') &&
    !hasTag('ArmorPenetration');
  const isTank =
    hasTag('Health') &&
    hasAnyTag(['Armor', 'SpellBlock']) &&
    !hasTag('Damage') &&
    !hasTag('CriticalStrike') &&
    !hasTag('AttackSpeed') &&
    !hasTag('LifeSteal');
  const isMarksman =
    !MARKSMAN_DENY_NAMES.has(name) &&
    !isSupport &&
    !isMage &&
    !isTank &&
    !hasTag('SpellDamage') &&
    !hasAnyTag(['ManaRegen', 'Heal']) &&
    (hasTag('CriticalStrike') ||
      hasTag('LifeSteal') ||
      hasTag('ArmorPenetration') ||
      (hasTag('AttackSpeed') && hasTag('Damage')) ||
      (hasTag('Damage') &&
        (description.includes('critical') ||
          description.includes('attack speed') ||
          description.includes('on-hit') ||
          description.includes('on hit') ||
          description.includes('lifesteal'))));
  const isAssassin =
    !isSupport &&
    !isMage &&
    !isTank &&
    !isMarksman &&
    hasTag('Damage') &&
    (hasTag('ArmorPenetration') || description.includes('lethality') || description.includes('execute'));
  const isFighter =
    !isSupport &&
    !isMage &&
    !isTank &&
    !isMarksman &&
    !isAssassin &&
    hasTag('Damage') &&
    (hasTag('Health') || hasTag('LifeSteal') || description.includes('omnivamp') || description.includes('sustain'));

  if (isBoots) {
    return 'Boots';
  }

  if (isMarksman) {
    return 'Marksman';
  }

  if (isSupport) {
    return 'Support';
  }

  if (isMage) {
    return 'Mage';
  }

  if (isTank) {
    return 'Tank';
  }

  if (isAssassin) {
    return 'Assassin';
  }

  if (isFighter) {
    return 'Fighter';
  }

  return 'Other';
}

function itemMatchesCategory(item: Item, category: ItemCategory) {
  if (category === 'All') {
    return true;
  }

  return getItemCategory(item) === category;
}

export default function CreateBuildPage({ params }: { params: { slug: string } }) {
  const router = useRouter();
  const [champion, setChampion] = useState<Champion | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [augments, setAugments] = useState<Augment[]>([]);
  const [spells, setSpells] = useState<SummonerSpell[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [selectedAugmentIds, setSelectedAugmentIds] = useState<string[]>([]);
  const [selectedSpellIds, setSelectedSpellIds] = useState<string[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ItemCategory>('All');
  const [focusedItemId, setFocusedItemId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');

  const aramItems = useMemo(() => sortItemsByPrice(dedupeItems(items.filter(isValidAramItem))), [items]);
  const itemMap = useMemo(() => new Map(aramItems.map((item) => [item.itemId, item])), [aramItems]);
  const filteredItems = useMemo(() => {
    const search = itemSearch.trim().toLowerCase();

    return aramItems
      .filter((item) => itemMatchesCategory(item, selectedCategory))
      .filter((item) => {
        if (!search) {
          return true;
        }

        return (
          item.name.toLowerCase().includes(search) ||
          item.tags.some((tag) => tag.toLowerCase().includes(search)) ||
          item.plaintext.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => (a.gold?.total ?? 0) - (b.gold?.total ?? 0) || a.name.localeCompare(b.name))
      .slice(0, 120);
  }, [aramItems, itemSearch, selectedCategory]);
  const filteredSpells = useMemo(() => {
    return spells.filter((spell) => spell.modes.includes('ARAM') || spell.modes.includes('CHERRY')).slice(0, 18);
  }, [spells]);
  const focusedItem =
    (focusedItemId ? itemMap.get(focusedItemId) : null) ??
    (selectedItemIds.length > 0 ? itemMap.get(selectedItemIds[selectedItemIds.length - 1]) : null) ??
    filteredItems[0] ??
    null;

  useEffect(() => {
    async function loadCreateBuildData() {
      setIsLoading(true);

      const [championResponse, itemsResponse, augmentsResponse, spellsResponse] = await Promise.all([
        fetch(`${API_URL}/champions/${params.slug}`),
        fetch(`${API_URL}/items`),
        fetch(`${API_URL}/augments`),
        fetch(`${API_URL}/summoner-spells`)
      ]);

      if (!championResponse.ok) {
        throw new Error('Champion not found.');
      }

      const [championPayload, itemsPayload, augmentsPayload, spellsPayload] = (await Promise.all([
        championResponse.json(),
        itemsResponse.json(),
        augmentsResponse.json(),
        spellsResponse.json()
      ])) as [ApiSingle<Champion>, ApiList<Item>, ApiList<Augment>, ApiList<SummonerSpell>];

      setChampion(championPayload.data);
      setTitle(`${championPayload.data.name} community build`);
      setDescription(`Share your best Mayhem setup for ${championPayload.data.name}.`);
      setItems(itemsPayload.data);
      setAugments(augmentsPayload.data);
      setSpells(spellsPayload.data);
      setSelectedAugmentIds(augmentsPayload.data.slice(0, 2).map((augment) => augment.id));
      setSelectedSpellIds(
        spellsPayload.data
          .filter((spell) => spell.modes.includes('ARAM') || spell.modes.includes('CHERRY'))
          .slice(0, 1)
          .map((spell) => spell.riotId)
      );
      setFocusedItemId(dedupeItems(itemsPayload.data.filter(isValidAramItem))[0]?.itemId ?? null);
      setIsLoading(false);
    }

    loadCreateBuildData().catch((error) => {
      setMessage(error instanceof Error ? error.message : 'Unable to load build form.');
      setIsLoading(false);
    });
  }, [params.slug]);

  function addItem(itemId: number) {
    setFocusedItemId(itemId);
    setSelectedItemIds((current) => {
      if (!itemMap.has(itemId) || current.includes(itemId) || current.length >= 6) {
        return current;
      }

      return [...current, itemId];
    });
  }

  function removeItemAt(index: number) {
    setSelectedItemIds((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function createBuild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!champion) {
      setMessage('Champion data is still loading.');
      return;
    }

    const response = await fetch(`${API_URL}/builds`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        championSlug: champion.slug,
        championId: champion.championId,
        title,
        authorName: 'Anonymous',
        itemIds: selectedItemIds,
        augmentIds: selectedAugmentIds,
        summonerSpellIds: selectedSpellIds,
        description,
        tags: champion.tags.map((tag) => tag.toLowerCase())
      })
    });
    const payload = (await response.json()) as { error?: string };

    if (!response.ok) {
      setMessage(payload.error ?? 'Could not create build.');
      return;
    }

    router.push(`/champions/${champion.slug}`);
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

      <form className="section-shell create-build-page shop-builder" onSubmit={createBuild}>
        <div className="create-topbar">
          <Link className="secondary-link" href={`/champions/${params.slug}`}>
            Back to Builds
          </Link>
          <div className="compact-champion-card">
            {champion ? <img alt="" src={champion.imageUrl} /> : null}
            <div>
              <span>Create Build</span>
              <strong>{champion?.name ?? params.slug}</strong>
              <p>{champion?.title ?? message}</p>
            </div>
          </div>
          <h1>{champion ? `Create ${champion.name} Build` : 'Create Build'}</h1>
        </div>

        <section className="build-basics-card">
          <label>
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label>
            Notes
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} />
          </label>
        </section>

        <section className="selected-build-card">
          <div className="panel-header">
            <h2>Build Order</h2>
            <span>{selectedItemIds.length}/6 selected</span>
          </div>
          <div className="build-slots">
            {ITEM_SLOT_LABELS.map((label, index) => {
              const item = itemMap.get(selectedItemIds[index]);

              return (
                <div className={`build-slot ${item ? 'filled' : ''}`} key={label}>
                  <span>{label}</span>
                  {item ? (
                    <>
                      <img alt="" src={item.imageUrl} />
                      <strong>{item.name}</strong>
                      <button onClick={() => removeItemAt(index)} type="button">
                        Remove
                      </button>
                    </>
                  ) : (
                    <p>Empty slot</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="item-shop-layout">
          <div className="item-shop-card">
            <div className="shop-header">
              <div>
                <p className="eyebrow">Item Shop</p>
                <h2>Choose Items</h2>
              </div>
              <input
                aria-label="Search items"
                placeholder="Search item or stat"
                value={itemSearch}
                onChange={(event) => setItemSearch(event.target.value)}
              />
            </div>

            <div className="item-tabs">
              {ITEM_CATEGORIES.map((category) => (
                <button
                  className={category === selectedCategory ? 'active' : ''}
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  type="button"
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="item-card-grid">
              {filteredItems.map((item) => (
                <button
                  className={selectedItemIds.includes(item.itemId) ? 'selected' : ''}
                  key={item.itemId}
                  onClick={() => addItem(item.itemId)}
                  onMouseEnter={() => setFocusedItemId(item.itemId)}
                  type="button"
                >
                  <img alt="" src={item.imageUrl} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>{item.tags.slice(0, 3).join(' / ') || item.plaintext}</small>
                  </span>
                  {item.gold?.total ? <em>{item.gold.total}</em> : null}
                </button>
              ))}
            </div>
          </div>

          <aside className="item-detail-card">
            {focusedItem ? (
              <>
                <div className="item-detail-header">
                  <img alt="" src={focusedItem.imageUrl} />
                  <div>
                    <strong>{focusedItem.name}</strong>
                    {focusedItem.gold?.total ? <span>{focusedItem.gold.total} gold</span> : null}
                  </div>
                </div>
                <div className="pill-row">
                  {focusedItem.tags.slice(0, 6).map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <p>{focusedItem.plaintext || cleanDescription(focusedItem.description) || 'No item details available.'}</p>
                {focusedItem.description ? <small>{cleanDescription(focusedItem.description)}</small> : null}
              </>
            ) : (
              <p>Select an item to inspect its details.</p>
            )}
          </aside>
        </section>

        <section className="lower-picker-grid">
          <div className="augment-shop-card">
            <div className="picker-title">
              <strong>Augments</strong>
              <span>{selectedAugmentIds.length}/6</span>
            </div>
            <div className="choice-grid">
              {augments.map((augment) => (
                <button
                  className={selectedAugmentIds.includes(augment.id) ? 'picked' : ''}
                  key={augment.id}
                  onClick={() => setSelectedAugmentIds((current) => toggleValue(current, augment.id, 6))}
                  type="button"
                >
                  {augment.name}
                </button>
              ))}
            </div>
          </div>

          <div className="spell-shop-card">
            <div className="picker-title">
              <strong>Summoner Spells</strong>
              <span>{selectedSpellIds.length}/2</span>
            </div>
            <div className="spell-choice-grid">
              {filteredSpells.map((spell) => (
                <button
                  className={selectedSpellIds.includes(spell.riotId) ? 'picked' : ''}
                  key={spell.riotId}
                  onClick={() => setSelectedSpellIds((current) => toggleValue(current, spell.riotId, 2))}
                  type="button"
                >
                  <img alt="" src={spell.imageUrl} />
                  <span>{spell.name}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="publish-row">
          <span>{message}</span>
          <button className="primary-action publish-action" type="submit">
            Publish
          </button>
        </div>
      </form>
    </main>
  );
}
