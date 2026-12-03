import React, { useEffect, useMemo, useState } from 'react';

const TYPES = ['all', 'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'fairy', 'bug', 'normal', 'poison', 'ground', 'rock', 'ghost', 'fighting', 'steel', 'flying', 'dark'];
const LABELS = { all: 'Todos', fire: 'Fuego', water: 'Agua', grass: 'Planta', electric: 'Eléctrico', psychic: 'Psíquico', ice: 'Hielo', dragon: 'Dragón', fairy: 'Hada', bug: 'Bicho', normal: 'Normal', poison: 'Veneno', ground: 'Tierra', rock: 'Roca', ghost: 'Fantasma', fighting: 'Lucha', steel: 'Acero', flying: 'Volador', dark: 'Siniestro' };
const REGIONS = [
  { id: 'kanto', name: 'Kanto', dex: 'kanto', label: '001—151' },
  { id: 'johto', name: 'Johto', dex: 'original-johto', label: '152—251' },
  { id: 'hoenn', name: 'Hoenn', dex: 'hoenn', label: '252—386' },
  { id: 'sinnoh', name: 'Sinnoh', dex: 'original-sinnoh', label: '387—493' },
  { id: 'unova', name: 'Teselia', dex: 'original-unova', label: '494—649' },
  { id: 'kalos', name: 'Kalos', dex: 'kalos-central', label: '650—721' },
  { id: 'alola', name: 'Alola', dex: 'original-alola', label: '722—809' },
  { id: 'galar', name: 'Galar', dex: 'galar', label: '810—898' },
  { id: 'hisui', name: 'Hisui', dex: 'hisui', label: '898+' },
  { id: 'paldea', name: 'Paldea', dex: 'paldea', label: '906+' }
];
const imageFor = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${id}.gif`;
const pad = id => `#${String(id).padStart(3, '0')}`;

function App() {
  const [pokemon, setPokemon] = useState([]);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [region, setRegion] = useState(REGIONS[0]);
  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem('pokedex-favorites') || '[]'));
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selected, setSelected] = useState(null);
  const [detailMeta, setDetailMeta] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeVariant, setActiveVariant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setPokemon([]);
    setSelected(null);
    fetch(`https://pokeapi.co/api/v2/pokedex/${region.dex}`)
      .then(response => { if (!response.ok) throw new Error('Pokédex unavailable'); return response.json(); })
      .then(data => {
        const unique = Array.from(new Map(data.pokemon_entries.map(entry => [entry.pokemon_species.name, entry.pokemon_species])).values());
        return Promise.all(unique.map(async species => {
          const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${species.name}`);
          if (!response.ok) return null;
          const p = await response.json();
          return { id: p.id, name: p.name, types: p.types.map(entry => entry.type.name), image: p.sprites.other && p.sprites.other.showdown?.front_default ? p.sprites.other.showdown.front_default : (p.sprites.other && (p.sprites.other['official-artwork'].front_default || (p.sprites.other['dream_world'] && p.sprites.other['dream_world'].front_default))) || imageFor(p.id), sprites: p.sprites, height: p.height, weight: p.weight, stats: p.stats, abilities: p.abilities, baseExperience: p.base_experience, speciesName: species.name };
        }));
      })
      .then(items => { if (active) { const available = items.filter(Boolean); setPokemon(available); setSelected(available[0] || null); setLoading(false); } })
      .catch(() => { if (active) { setError(true); setLoading(false); } });
    return () => { active = false; };
  }, [region]);

  const filtered = useMemo(() => pokemon.filter(p =>
    (!query || p.name.includes(query.toLowerCase()) || String(p.id).includes(query.replace('#', ''))) &&
    (type === 'all' || p.types.includes(type)) && (!onlyFavorites || favorites.includes(p.id))
  ), [pokemon, query, type, onlyFavorites, favorites]);

  const toggleFavorite = id => setFavorites(current => {
    const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
    localStorage.setItem('pokedex-favorites', JSON.stringify(next));
    return next;
  });

  const openPokemon = async pokemonItem => {
    setSelected(pokemonItem);
    setDetailMeta(null);
    setActiveVariant(null);
    setDetailLoading(true);
    try {
      const response = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${pokemonItem.speciesName || pokemonItem.name}`);
      if (!response.ok) throw new Error('No species data');
      const species = await response.json();
      const varieties = species.varieties.filter(variant => !variant.is_default);
      const forms = await Promise.all(varieties.slice(0, 12).map(async variant => {
        try {
          const formResponse = await fetch(variant.pokemon.url);
          if (!formResponse.ok) return null;
          const form = await formResponse.json();
          return { name: variant.pokemon.name.replace(`${pokemonItem.name}-`, '').replace(/-/g, ' '), image: form.sprites.other && form.sprites.other['official-artwork'].front_default || form.sprites.front_default, types: form.types.map(entry => entry.type.name) };
        } catch (e) { return null; }
      }));
      const description = species.flavor_text_entries.find(entry => entry.language.name === 'es') || species.flavor_text_entries.find(entry => entry.language.name === 'en');
      setDetailMeta({ genus: (species.genera.find(item => item.language.name === 'es') || species.genera.find(item => item.language.name === 'en') || {}).genus, description: description ? description.flavor_text.replace(/[\n\f]/g, ' ') : '', captureRate: species.capture_rate, happiness: species.base_happiness, eggGroups: species.egg_groups.map(group => group.name), color: species.color.name, habitat: species.habitat && species.habitat.name, genderRate: species.gender_rate, forms: forms.filter(Boolean) });
    } catch (e) { setDetailMeta({ forms: [] }); }
    setDetailLoading(false);
  };

  const variantOptions = selected ? [
    { key: 'male', label: 'Macho', image: selected.sprites?.other?.showdown?.front_default, available: true },
    { key: 'female', label: 'Hembra', image: selected.sprites?.other?.showdown?.front_female, available: Boolean(selected.sprites?.other?.showdown?.front_female) },
    { key: 'shiny-male', label: 'Macho shiny', image: selected.sprites?.other?.showdown?.front_shiny, available: Boolean(selected.sprites?.other?.showdown?.front_shiny) },
    { key: 'shiny-female', label: 'Hembra shiny', image: selected.sprites?.other?.showdown?.front_shiny_female, available: Boolean(selected.sprites?.other?.showdown?.front_shiny_female) }
  ] : [];

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-ball"><i /></span><span>Poké<span className="brand-accent">dex</span></span></a><div className="top-note"><span className="live-dot" /> POKÉDEX REGIONAL <b>{region.name.toUpperCase()}</b></div><button className={`favorite-toggle ${onlyFavorites ? 'active' : ''}`} onClick={() => setOnlyFavorites(!onlyFavorites)}><span>♥</span> Favoritos <b>{favorites.length}</b></button></header>
    <section className="intro" id="top"><div className="intro-copy"><div className="eyebrow"><span /> TU AVENTURA EMPIEZA AQUÍ</div><h1>El mundo Pokémon,<br /><em>en tu bolsillo.</em></h1><p>Descubre, explora y encuentra a tu próximo compañero de aventura.</p></div><div className="hero-art"><div className="hero-ring" /><div className="hero-number">3D · #{selected ? String(selected.id).padStart(3, '0') : '025'}</div><img key={selected ? selected.id : 'hero'} className="animated-sprite hero-img" src={selected ? (selected.image || imageFor(selected.id)) : imageFor(25)} alt={selected ? selected.name : 'Pikachu'} /><span className="sparkle sparkle-one">✳</span><span className="sparkle sparkle-two">✦</span><div className="hero-caption">{selected ? selected.name.toUpperCase() : 'PIKACHU'} <span>✦</span></div></div></section>
    <section className="explorer"><div className="section-heading"><div><div className="eyebrow muted">REGIONES DEL MUNDO POKÉMON</div><h2>Elige tu región <span>✳</span></h2></div><div className="result-count"><b>{filtered.length}</b> Pokémon encontrados</div></div>
      <div className="region-selector" aria-label="Elige una región">{REGIONS.map(item => <button key={item.id} className={`region-card ${region.id === item.id ? 'region-active' : ''}`} onClick={() => { setRegion(item); setType('all'); setQuery(''); }}><span className="region-pin">{region.id === item.id ? '✦' : '◦'}</span><b>{item.name}</b><small>{item.label}</small></button>)}</div>
      <div className="controls"><label className="search"><span>⌕</span><input aria-label="Buscar Pokémon" placeholder="Busca por nombre o número..." value={query} onChange={e => setQuery(e.target.value)} /><kbd>⌘ K</kbd></label><div className="type-select"><span>TIPO</span><select value={type} onChange={e => setType(e.target.value)} aria-label="Filtrar por tipo">{TYPES.map(t => <option value={t} key={t}>{t === 'all' ? 'Todos los tipos' : LABELS[t]}</option>)}</select></div></div>
      <div className="type-chips">{TYPES.slice(0, 9).map(t => <button key={t} className={`chip ${type === t ? 'selected' : ''} ${t !== 'all' ? `chip-${t}` : ''}`} onClick={() => setType(t)}>{t !== 'all' && <span className="chip-dot" />}{LABELS[t]}</button>)}</div>
      {loading && <div className="state-message"><span className="loader" /> Explorando la región de {region.name}...</div>}
      {error && <div className="state-message error">No se pudo conectar con PokéAPI. Comprueba tu conexión e inténtalo de nuevo.</div>}
      {!loading && !error && filtered.length === 0 && <div className="state-message">No encontramos Pokémon con esos filtros. Prueba otra búsqueda.</div>}
      <div className="pokemon-grid">{filtered.map(p => <article className={`pokemon-card type-bg-${p.types[0]}`} key={p.id} onClick={() => openPokemon(p)} onKeyPress={e => { if (e.key === 'Enter') openPokemon(p); }} onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - .5) * -10}deg`); e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 12}deg`); }} onMouseLeave={e => { e.currentTarget.style.setProperty('--rx', '0deg'); e.currentTarget.style.setProperty('--ry', '0deg'); }} role="button" tabIndex="0" aria-label={`Ver ${p.name}`}><span className="card-number">{pad(p.id)}</span><button className={`heart ${favorites.includes(p.id) ? 'is-favorite' : ''}`} onClick={e => { e.stopPropagation(); toggleFavorite(p.id); }} aria-label={favorites.includes(p.id) ? 'Quitar de favoritos' : 'Añadir a favoritos'}>♥</button><img loading="lazy" className="animated-sprite card-sprite" src={p.image || imageFor(p.id)} alt={p.name} /><div className="card-info"><span className="pokemon-name">{p.name}</span><span className="card-types">{p.types.map(t => <span className={`type-pill ${t}`} key={t}>{LABELS[t] || t}</span>)}</span></div></article>)}</div>
    </section>
    <footer><span className="brand small"><span className="brand-ball"><i /></span> Pokédex</span><span>Hecha para entrenadores curiosos. Datos de <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">PokéAPI</a>.</span><span>KANTO · 001—151</span></footer>
    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className={`detail-modal type-bg-${selected.types[0]}`} onClick={e => e.stopPropagation()}><button className="close-modal" onClick={() => setSelected(null)} aria-label="Cerrar">×</button><span className="detail-id">{pad(selected.id)} · {region.name.toUpperCase()}</span><div className="detail-showcase"><img className="detail-art-3d animated-sprite detail-hero-img" src={activeVariant ? activeVariant.image : selected.image || imageFor(selected.id)} alt={`${selected.name}${activeVariant ? ` ${activeVariant.label}` : ''}`} /></div><h2>{selected.name}</h2>{detailMeta && detailMeta.genus && <p className="pokemon-genus">{detailMeta.genus}</p>}<div className="detail-types">{selected.types.map(t => <span className={`type-pill ${t}`} key={t}>{LABELS[t] || t}</span>)}</div><div className="variant-section"><div className="detail-section-title">ASPECTO Y VARIANTES</div><div className="variant-grid">{variantOptions.map(variant => <button key={variant.key} className={`variant-option ${!variant.available ? 'variant-unavailable' : ''} ${activeVariant && activeVariant.key === variant.key ? 'variant-selected' : ''}`} disabled={!variant.available} onClick={() => setActiveVariant(variant.available ? variant : null)}><span className="variant-thumb">{variant.image && <img src={variant.image} alt="" />}</span><span>{variant.label}</span></button>)}</div>{detailMeta && detailMeta.forms && detailMeta.forms.length > 0 && <><div className="detail-section-title forms-title">FORMAS ALTERNATIVAS</div><div className="form-grid">{detailMeta.forms.map((form, index) => <button className="form-option" key={`${form.name}-${index}`} onClick={() => form.image && setActiveVariant({ key: `form-${index}`, label: form.name, image: form.image })}><img src={form.image || imageFor(selected.id)} alt="" /><span>{form.name || 'Forma alternativa'}</span></button>)}</div></>}</div><div className="detail-measures"><span><b>{(selected.height / 10).toFixed(1)} m</b>ALTURA</span><span><b>{(selected.weight / 10).toFixed(1)} kg</b>PESO</span></div>{detailLoading && <div className="detail-fetching"><span className="loader" /> Cargando datos de especie y formas...</div>}{detailMeta && <><div className="detail-section-title info-title">FICHA BIOLÓGICA</div>{detailMeta.description && <p className="pokemon-description">{detailMeta.description}</p>}<div className="biology-grid"><span><small>HÁBITAT</small><b>{detailMeta.habitat || 'Desconocido'}</b></span><span><small>COLOR</small><b>{detailMeta.color}</b></span><span><small>CAPTURA</small><b>{detailMeta.captureRate}/255</b></span><span><small>FELICIDAD BASE</small><b>{detailMeta.happiness}</b></span><span className="biology-wide"><small>GRUPO HUEVO</small><b>{detailMeta.eggGroups.join(', ') || 'Desconocido'}</b></span></div></>}<div className="detail-section-title info-title">ESTADÍSTICAS BASE</div><div className="stats">{selected.stats.map(s => <div className="stat" key={s.stat.name}><span>{({ 'hp': 'PS', 'attack': 'Ataque', 'defense': 'Defensa', 'special-attack': 'At. especial', 'special-defense': 'Def. especial', 'speed': 'Velocidad' })[s.stat.name] || s.stat.name}</span><div><i style={{ width: `${Math.min(s.base_stat / 1.5, 100)}%` }} /></div><b>{s.base_stat}</b></div>)}</div><div className="detail-section-title info-title">HABILIDADES</div><div className="ability-list">{(selected.abilities || []).map(item => <span className="ability-chip" key={item.ability.name}>{item.ability.name.replace(/-/g, ' ')}{item.is_hidden && <small> OCULTA</small>}</span>)}</div><button className="detail-favorite" onClick={() => toggleFavorite(selected.id)}>{favorites.includes(selected.id) ? '♥ En tus favoritos' : '♡ Añadir a favoritos'}</button></section></div>}
  </main>;
}

export default App;