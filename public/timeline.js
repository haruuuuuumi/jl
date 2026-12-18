(() => {
  const controls = document.querySelector('.timeline-controls');
  const query = document.querySelector('#timeline-search');
  const theme = document.querySelector('#timeline-theme');
  const platform = document.querySelector('#timeline-platform');
  const reset = document.querySelector('#timeline-reset');
  const results = document.querySelector('#timeline-results');
  for (const [anchor, clips] of window.JeoleeTimelineClips ?? []) {
    const sources = document.getElementById(anchor)?.querySelector('.timeline-sources');
    if (!sources) continue;
    for (const [id, label] of [...clips].reverse()) {
      const link = document.createElement('a');
      link.href = '/moments?clip=' + encodeURIComponent(id);
      link.textContent = 'Watch in Moments · ' + label;
      const row = document.createElement('li');
      row.append(link);
      sources.prepend(row);
    }
  }

  const chapters = [...document.querySelectorAll('.timeline-chapter')].map(section => ({
    section,
    jump: document.querySelector(`.timeline-jumps a[href="#${section.id}"]`),
    events: [...section.querySelectorAll('.timeline-event')].map(element => ({
      element,
      searchText: element.textContent.toLowerCase(),
      platforms: element.dataset.platforms.split(' '),
    })),
  }));

  function filterTimeline() {
    const words = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const { section, jump, events } of chapters) {
      let chapterMatches = 0;
      for (const { element, searchText, platforms } of events) {
        const visible = (!theme.value || element.dataset.theme === theme.value)
          && (!platform.value || platforms.includes(platform.value))
          && words.every(word => searchText.includes(word));
        element.hidden = !visible;
        if (visible) chapterMatches++;
      }
      section.hidden = chapterMatches === 0;
      jump.hidden = section.hidden;
      matches += chapterMatches;
    }
    document.querySelector('.timeline-jumps').hidden = matches === 0;
    results.textContent = matches === 0 ? 'No moments match. Try another search or reset the filters.'
      : `${matches} ${matches === 1 ? 'moment' : 'moments'}`;
  }

  controls.hidden = false;
  results.hidden = false;
  query.addEventListener('input', filterTimeline);
  theme.addEventListener('change', filterTimeline);
  platform.addEventListener('change', filterTimeline);
  reset.addEventListener('click', () => {
    query.value = '';
    theme.value = '';
    platform.value = '';
    filterTimeline();
    query.focus();
  });
  filterTimeline();
})();
