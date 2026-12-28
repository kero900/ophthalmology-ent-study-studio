/* Layout 3: command bar, on-demand drawers, and a PDF-first reading workspace. */
(() => {
  'use strict';

  const unitByArchiveId = {
    'oph-l01': 'L01', 'oph-l02': 'L03', 'oph-l03': 'L04', 'oph-l04': 'L02',
    'oph-l05': 'L05', 'oph-l06': 'L06', 'oph-l07': 'L07', 'oph-l08': 'L08',
    'oph-l09': 'L09', 'oph-l10': 'L13', 'oph-l11': 'L11', 'oph-l12': 'L10',
    'oph-l13': 'L12'
  };
  const byId = (id) => document.getElementById(id);
  const primaryDrawer = byId('primary-drawer');
  const lectureDrawer = byId('lecture-drawer');
  const toolsDrawer = byId('study-tools-drawer');
  const libraryView = byId('view-library');
  const backdrop = byId('drawer-backdrop');
  const menuToggle = byId('main-menu-toggle');
  const lectureToggle = byId('lecture-drawer-toggle');
  const toolsToggle = byId('study-tools-toggle');
  const mobileMore = byId('mobile-more-button');
  const libraryTools = document.querySelector('.library-tools');
  const progressLabel = byId('reader-progress-label');
  const progressFill = byId('reader-progress-fill');
  const readerToolsToggle = byId('reader-tools-toggle');
  const readerToolsBar = document.querySelector('.reader-lower-tools');
  let activePanel = null;
  let toolsCollapsed = false;

  function currentView() {
    return window.ClinicalStudio ? window.ClinicalStudio.activeView : 'dashboard';
  }

  function notice(message) {
    const target = byId('app-notice');
    if (target) target.textContent = message;
  }

  function setPanel(panel) {
    activePanel = panel || null;
    if (primaryDrawer) {
      const open = activePanel === 'navigation';
      primaryDrawer.classList.toggle('is-open', open);
      primaryDrawer.setAttribute('aria-hidden', String(!open));
      primaryDrawer.inert = !open;
    }
    if (lectureDrawer) {
      const open = activePanel === 'lectures';
      lectureDrawer.classList.toggle('is-open', open);
      lectureDrawer.setAttribute('aria-hidden', String(!open));
      lectureDrawer.inert = !open;
    }
    if (libraryTools) libraryTools.classList.toggle('is-drawer-open', activePanel === 'lectures');
    if (libraryView) libraryView.classList.toggle('lecture-drawer-open', activePanel === 'lectures');
    if (toolsDrawer) {
      const open = activePanel === 'tools';
      toolsDrawer.classList.toggle('is-open', open);
      toolsDrawer.setAttribute('aria-hidden', String(!open));
      toolsDrawer.inert = !open;
    }
    if (backdrop) backdrop.hidden = !activePanel;
    if (menuToggle) menuToggle.setAttribute('aria-expanded', String(activePanel === 'navigation'));
    if (lectureToggle) lectureToggle.setAttribute('aria-expanded', String(activePanel === 'lectures'));
    if (toolsToggle) toolsToggle.setAttribute('aria-expanded', String(activePanel === 'tools'));
    if (mobileMore) mobileMore.setAttribute('aria-expanded', String(activePanel === 'tools'));
    document.body.classList.toggle('has-open-drawer', Boolean(activePanel));
  }

  function openLectureDrawer() {
    if (currentView() !== 'library' && window.ClinicalStudio) {
      window.ClinicalStudio.selectView('library');
      return;
    }
    setPanel('lectures');
    const search = byId('lecture-search');
    if (search) window.setTimeout(() => search.focus({ preventScroll: true }), 90);
  }

  function openToolsDrawer() {
    setPanel(activePanel === 'tools' ? null : 'tools');
  }

  function setReaderToolsCollapsed(collapsed) {
    toolsCollapsed = Boolean(collapsed);
    if (readerToolsBar) readerToolsBar.classList.toggle('tools-collapsed', toolsCollapsed);
    if (readerToolsToggle) {
      readerToolsToggle.setAttribute('aria-expanded', String(!toolsCollapsed));
      readerToolsToggle.setAttribute('aria-label', toolsCollapsed ? 'Show quick study tools' : 'Hide quick study tools');
      const symbol = readerToolsToggle.querySelector('span[aria-hidden="true"]');
      const label = readerToolsToggle.querySelector('span:last-child');
      if (symbol) symbol.textContent = toolsCollapsed ? '+' : '−';
      if (label) label.textContent = toolsCollapsed ? 'Show tools' : 'Hide tools';
    }
  }

  function currentLecture() {
    if (!window.LectureLibrary) return null;
    const current = window.LectureLibrary.getCurrent();
    if (!current || !current.id) return null;
    return { ...current, lecture: window.LectureLibrary.getLecture(current.id), unit: unitByArchiveId[current.id] || '' };
  }

  function updateProgress() {
    if (!progressLabel || !progressFill) return;
    const current = currentLecture();
    if (!current || !current.lecture || byId('lecture-viewer')?.hidden) {
      progressLabel.textContent = 'Choose a lecture to begin';
      progressFill.style.width = '0%';
      const track = progressFill.parentElement;
      if (track) track.setAttribute('aria-valuenow', '0');
      return;
    }
    const total = Math.max(1, Number(current.lecture.pages) || 1);
    const page = Math.max(1, Math.min(total, Number(current.page) || 1));
    const percent = Math.round(page * 100 / total);
    progressLabel.textContent = `Page ${page} of ${total} · ${percent}%`;
    progressFill.style.width = `${percent}%`;
    const track = progressFill.parentElement;
    if (track) track.setAttribute('aria-valuenow', String(percent));
  }

  function openStudy(type, unit, speakNow) {
    setPanel(null);
    if (!window.ClinicalStudio) return;
    window.ClinicalStudio.selectView('study');
    const typeSelect = byId('minor-study-type');
    const lectureSelect = byId('minor-study-lecture');
    const search = byId('minor-study-search');
    if (typeSelect) {
      typeSelect.value = type;
      typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (lectureSelect) {
      lectureSelect.value = unit || '';
      lectureSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (search && search.value) {
      search.value = '';
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const destination = byId('study-content');
    if (destination) destination.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (speakNow) {
      window.requestAnimationFrame(() => {
        const audio = byId('minor-study-audio');
        if (audio && !audio.disabled) audio.click();
        else notice('Audio for this lecture is not available in the indexed study set.');
      });
    }
  }

  function openNotes() {
    const current = currentLecture();
    if (!current) {
      notice('Choose a lecture first, then open its supplemental notes.');
      openLectureDrawer();
      return;
    }
    setPanel(null);
    if (currentView() !== 'library' && window.ClinicalStudio) window.ClinicalStudio.selectView('library');
    if (window.LectureLibrary) window.LectureLibrary.open(current.id, current.page);
    if (libraryView) libraryView.classList.add('notes-open');
    const notes = byId('supplemental-notes');
    if (notes) window.setTimeout(() => notes.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }

  function runTool(action) {
    setPanel(null);
    const current = currentLecture();
    if (action === 'notes') { openNotes(); return; }
    if (action === 'spelling') {
      if (window.ClinicalStudio) window.ClinicalStudio.selectView('spelling');
      return;
    }
    if (action === 'mcq-ospe') {
      openStudy('card', current && current.unit);
      return;
    }
    if (action === 'explanation' || action === 'audio') {
      if (!current || !current.unit) {
        notice('No verified Study mapping is available for this lecture yet; its source files remain in the library.');
        return;
      }
      openStudy('lecture', current.unit, action === 'audio');
    }
  }

  function initialize() {
    document.documentElement.classList.add('layout-three');
    setPanel(null);
    setReaderToolsCollapsed(false);
    if (window.LectureLibrary) {
      const counts = window.LectureLibrary.counts();
      const count = byId('topbar-lecture-count');
      if (count) count.textContent = `${counts.lectures} lectures`;
    }
    updateProgress();
    const viewer = byId('lecture-viewer');
    if (viewer) new MutationObserver(() => window.requestAnimationFrame(updateProgress)).observe(viewer, { childList: true, subtree: true, attributes: true });

    document.addEventListener('studio:view', (event) => {
      const view = event.detail && event.detail.view;
      if (view === 'library') setPanel('lectures');
      else setPanel(null);
    });
    document.addEventListener('lecture-library:view', (event) => {
      if (event.detail && event.detail.view === 'library') setPanel('lectures');
      else setPanel(null);
    });
    document.addEventListener('lecture-library:open', () => {
      setPanel(null);
      if (libraryView) libraryView.classList.remove('notes-open');
      updateProgress();
    });
    document.addEventListener('click', (event) => {
      const target = event.target.closest('button, [data-tool-action]');
      if (!target) return;
      if (target === readerToolsToggle) {
        setReaderToolsCollapsed(!toolsCollapsed);
        return;
      }
      if (target === menuToggle) {
        setPanel(activePanel === 'navigation' ? null : 'navigation');
        return;
      }
      if (target === lectureToggle || target.id === 'mobile-library-button') {
        openLectureDrawer();
        return;
      }
      if (target === toolsToggle || target === mobileMore) {
        openToolsDrawer();
        return;
      }
      if (target === backdrop || target.hasAttribute('data-close-drawers')) {
        setPanel(null);
        return;
      }
      if (target.hasAttribute('data-tool-action')) runTool(target.getAttribute('data-tool-action'));
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && activePanel) setPanel(null);
    });
    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-ll-action="page"], [data-ll-action="prev-page"], [data-ll-action="next-page"], [data-ll-page-input]')) window.setTimeout(updateProgress, 0);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
