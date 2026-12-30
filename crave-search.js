'use strict';

(() => {
  const page = document.querySelector('.explore-page[data-page="search"]');
  const input = document.getElementById('feed-search');
  const results = document.getElementById('search-results');
  const count = document.getElementById('results-count');
  const surprise = document.getElementById('crave-surprise');
  if (!page || !input || !results) return;

  const related = document.createElement('section');
  related.className = 'crave-related-search';
  related.setAttribute('aria-label', 'Related searches');
  related.hidden = true;
  page.querySelector('.explore-search')?.after(related);

  const normalize = value => String(value || '').toLocaleLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim();

  const nativeFeedPreviews = new Map(Array.from(results.querySelectorAll('.search-open'), button => {
    const title = button.querySelector('.search-card-copy strong')?.textContent;
    return [normalize(title), button];
  }).filter(([title]) => title));

  function searchables() {
    const found = new Map();
    const add = (selector, kind) => document.querySelectorAll(selector).forEach(element => {
      if (!found.has(element)) found.set(element, { element, kind });
    });
    add('.feed-item', 'Video');
    add('[data-cms-searchable]', 'Video');
    add('.nudes-discover-card', 'Picture');
    add('.ic-video-card', 'Pay per video');
    add('.ic-vault-card', 'Kink Monthly');
    add('.live-card', 'Live room');
    add('.genre-card, .ic-category-grid button, .ic-niche-grid button', 'Category');
    return [...found.values()];
  }

  function titleOf(element) {
    return element.dataset.title || element.dataset.discoverTitle || element.dataset.liveName ||
      element.querySelector('.feed-copy h3, .discover-byline strong, .ic-video-meta strong, .ic-vault-meta-copy strong, .live-card-name, .genre-name')?.textContent.trim() ||
      element.textContent.trim().replace(/\s+/g, ' ').slice(0, 90) || element.dataset.creator || 'Creator pick';
  }

  function descriptionOf(element) {
    return [element.dataset.creator, element.dataset.category, element.dataset.tags, element.dataset.discoverCreator,
      element.dataset.discoverCopy,
      element.querySelector('.feed-copy p, .discover-byline small, .discover-tag, .ic-video-meta small, .ic-vault-meta-copy small, .live-card-kind')?.textContent.trim()]
      .filter(Boolean).join(' · ');
  }

  function searchableText(element) {
    return normalize([
      titleOf(element), descriptionOf(element), element.dataset.title, element.dataset.creator,
      element.dataset.category, element.dataset.tags, element.dataset.searchTerm, element.dataset.nudesTags, element.getAttribute('aria-label'),
      element.textContent, ...Array.from(element.querySelectorAll('img[alt]'), image => image.alt)
    ].filter(Boolean).join(' '));
  }

  function openSource(element) {
    if (element.matches('.nudes-discover-card, .live-card, .genre-card, .ic-category-grid button, .ic-niche-grid button')) {
      element.click();
    } else if (element.matches('.feed-item')) {
      const title = normalize(titleOf(element));
      const preview = nativeFeedPreviews.get(title) || [...document.querySelectorAll('#video-carousel .video-preview-card')]
        .find(card => normalize(card.querySelector('.video-preview-copy strong')?.textContent) === title);
      if (preview) preview.click();
      else {
        document.querySelector('.nav-item[data-tab="home"]')?.click();
        requestAnimationFrame(() => element.scrollIntoView({ behavior:'smooth', block:'center' }));
      }
    } else {
      (element.querySelector('button, .feed-scene') || element).click();
    }
  }

  function addSuggestion(options, value, label) {
    const query = String(value || '').trim();
    const key = normalize(query);
    if (query.length < 3 || !label || options.some(option => option.key === key)) return;
    options.push({ key, query, label });
  }

  function renderRelated(matching, query) {
    related.replaceChildren();
    if (!query || !matching.length) {
      related.hidden = true;
      return;
    }

    const heading = document.createElement('h3');
    heading.textContent = 'Related searches';
    const items = document.createElement('div');
    items.className = 'crave-related-search-items';
    const suggestions = [];
    matching.forEach(({ element, kind }) => {
      const title = titleOf(element);
      const creator = element.dataset.creator || element.dataset.discoverCreator || element.dataset.liveName ||
        element.querySelector('.discover-byline small, .ic-video-meta small, .ic-vault-meta-copy small')?.textContent.split('·')[0].trim();
      addSuggestion(suggestions, title, `${kind} · ${title}`);
      if (creator) addSuggestion(suggestions, creator, `Creator · ${creator}`);
    });

    if (!suggestions.length) {
      related.hidden = true;
      return;
    }

    suggestions.slice(0, 6).forEach(suggestion => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = suggestion.label;
      chip.addEventListener('click', () => {
        input.value = suggestion.query;
        input.focus();
        render();
      });
      items.append(chip);
    });
    related.append(heading, items);
    related.hidden = false;
  }

  function render() {
    const query = normalize(input.value);
    const terms = query.split(/\s+/).filter(Boolean);
    const matching = searchables()
      .map(item => ({ ...item, text: searchableText(item.element) }))
      .filter(item => terms.length === 0 || terms.every(term => item.text.includes(term)))
      .map((item, index) => {
        const title = normalize(titleOf(item.element));
        const creator = normalize(item.element.dataset.creator || item.element.dataset.discoverCreator || item.element.dataset.liveName);
        const score = query && title === query ? 4 : query && title.startsWith(query) ? 3 : query && creator.includes(query) ? 2 : query ? 1 : 0;
        return { ...item, index, score };
      })
      .sort((a, b) => b.score - a.score || a.index - b.index);

    renderRelated(matching, query);
    results.replaceChildren();
    if (count) count.textContent = `${matching.length} ${matching.length === 1 ? 'result' : 'results'}`;
    if (!matching.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = 'No matches yet. Try a creator, title, topic, room, or category.';
      results.append(empty);
      return;
    }

    const cards = document.createDocumentFragment();
    matching.forEach(({ element, kind }) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `crave-result-card crave-result-${kind.toLowerCase().replaceAll(' ', '-')}`;
      card.setAttribute('aria-label', `${kind}: ${titleOf(element)}`);
      const art = document.createElement('span');
      art.className = 'crave-result-art';
      const sourceArt = element.querySelector('.feed-scene, .discover-art, .ic-video-art, .ic-vault-thumb, .live-portrait, .cms-content-art');
      if (sourceArt) {
        const style = getComputedStyle(sourceArt);
        art.style.backgroundImage = style.backgroundImage;
        art.style.backgroundColor = style.backgroundColor;
        sourceArt.querySelectorAll('span').forEach(node => {
          if (node.classList.contains('discover-portrait')) return;
          const mark = document.createElement('span');
          mark.className = `crave-result-mark ${node.className}`;
          mark.textContent = node.textContent.trim();
          art.append(mark);
        });
      }
      const type = document.createElement('span');
      type.className = 'crave-result-type';
      type.textContent = kind;
      art.append(type);
      const copy = document.createElement('span');
      copy.className = 'crave-result-copy';
      const title = document.createElement('strong');
      title.textContent = titleOf(element);
      const subtitle = document.createElement('small');
      subtitle.textContent = descriptionOf(element) || 'Explore this creator and their latest posts';
      copy.append(title, subtitle);
      card.append(art, copy);
      card.addEventListener('click', () => openSource(element));
      cards.append(card);
    });
    results.append(cards);
  }

  // Own the search behavior so older home-feed handlers cannot overwrite these mixed results.
  input.addEventListener('input', event => {
    event.stopImmediatePropagation();
    render();
  }, true);
  input.addEventListener('search', render);
  surprise?.addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const cards = results.querySelectorAll('.crave-result-card');
    if (!cards.length) return;
    cards[Math.floor(Math.random() * cards.length)].click();
  }, true);
  document.querySelector('.nav-item[data-tab="search"]')?.addEventListener('click', () => requestAnimationFrame(render));
  render();
})();
