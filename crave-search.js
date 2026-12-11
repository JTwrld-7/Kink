'use strict';

(() => {
  const page = document.querySelector('.explore-page[data-page="search"]');
  const input = document.getElementById('feed-search');
  const results = document.getElementById('search-results');
  const count = document.getElementById('results-count');
  const surprise = document.getElementById('crave-surprise');
  if (!page || !input || !results) return;

  let shuffleSeed = Math.random();
  const searchables = () => [
    ...Array.from(document.querySelectorAll('.feed-item'), element => ({ element, kind: 'Video' })),
    ...Array.from(document.querySelectorAll('.nudes-discover-card'), element => ({ element, kind: 'Picture' })),
    ...Array.from(document.querySelectorAll('.ic-video-card'), element => ({ element, kind: 'Pay per video' })),
    ...Array.from(document.querySelectorAll('.ic-vault-card'), element => ({ element, kind: 'Kink Monthly' })),
    ...Array.from(document.querySelectorAll('.live-card'), element => ({ element, kind: 'Live room' }))
  ];

  function titleOf(element) {
    return element.dataset.title || element.dataset.discoverTitle || element.dataset.liveName ||
      element.querySelector('.feed-copy h3, .discover-byline strong, .ic-video-meta strong, .ic-vault-meta-copy strong, .live-card-name')?.textContent.trim() ||
      element.dataset.creator || 'Creator pick';
  }
  function descriptionOf(element) {
    return [element.dataset.creator, element.dataset.category, element.dataset.discoverCreator,
      element.querySelector('.feed-copy p, .discover-byline small, .ic-video-meta small, .ic-vault-meta-copy small, .live-card-kind')?.textContent.trim()]
      .filter(Boolean).join(' · ');
  }
  function openSource(element) {
    if (element.matches('.nudes-discover-card,.live-card')) element.click();
    else if (element.matches('.feed-item')) element.querySelector('button, .feed-scene')?.click();
    else element.querySelector('button')?.click();
  }

  function render() {
    const query = input.value.trim().toLocaleLowerCase();
    const all = searchables();
    const matching = all.filter(({ element }) => `${titleOf(element)} ${descriptionOf(element)} ${element.textContent}`.toLocaleLowerCase().includes(query));
    matching.sort((a, b) => {
      const aa = Math.sin((a.element.dataset.order || titleOf(a.element)).length * 12.9898 + shuffleSeed * 78.233) * 43758.5453;
      const bb = Math.sin((b.element.dataset.order || titleOf(b.element)).length * 12.9898 + shuffleSeed * 78.233) * 43758.5453;
      return (aa - Math.floor(aa)) - (bb - Math.floor(bb));
    });
    results.replaceChildren();
    count.textContent = `${matching.length} ${matching.length === 1 ? 'result' : 'results'}`;
    if (!matching.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = 'No matches yet. Try a creator, title, or topic.';
      results.append(empty);
      return;
    }
    matching.forEach(({ element, kind }) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `crave-result-card crave-result-${kind.toLowerCase().replaceAll(' ', '-')}`;
      card.setAttribute('aria-label', `${kind}: ${titleOf(element)}`);
      const art = document.createElement('span');
      art.className = 'crave-result-art';
      const sourceArt = element.querySelector('.feed-scene, .discover-art, .ic-video-art, .ic-vault-thumb, .live-portrait');
      if (sourceArt) {
        art.style.background = getComputedStyle(sourceArt).backgroundImage || getComputedStyle(sourceArt).background;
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
      results.append(card);
    });
  }

  input.addEventListener('input', render);
  surprise?.addEventListener('click', () => { shuffleSeed = Math.random(); render(); });
  document.querySelector('.nav-item[data-tab="search"]')?.addEventListener('click', () => requestAnimationFrame(render));
  render();
})();
