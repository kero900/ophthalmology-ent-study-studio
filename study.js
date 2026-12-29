/* Minor Clinical Studio — isolated study UI; does not modify the main app or OSPE-bank component. */
(function () {
  'use strict';

  const DATA = window.MINOR_STUDY_DATA;
  const TYPE_LABELS = {
    all: 'Everything',
    card: 'Cards & MCQs',
    lecture: 'Lecture notes',
    visual: 'Visual OSCE atlas',
    reference: 'Quick references'
  };
  const state = { type: 'all', unit: '', query: '', position: 0, choice: null, matches: [], speaking: false, utteranceToken: 0 };
  let isInitialized = false;
  let controls, content, navigation, speechButton, speechStatus;

  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const norm = (value) => String(value == null ? '' : value).normalize('NFKD').toLowerCase();
  const flatten = (value) => {
    if (value == null) return '';
    if (Array.isArray(value)) return value.map(flatten).join(' ');
    if (typeof value === 'object') return Object.values(value).map(flatten).join(' ');
    return String(value);
  };
  const activeSubject = () => window.ClinicalStudioSubject === 'ent' ? 'ent' : 'oph';
  const allRecords = () => (DATA && Array.isArray(DATA.records)) ? DATA.records : [];
  const reviewNoteCount = () => allRecords().filter((item) => item.type === 'lecture').reduce((sum, item) => sum + (item.extras || []).length, 0);
  const getLectureLabel = (unit) => {
    if (!unit) return '';
    const lecture = allRecords().find((item) => item.type === 'lecture' && item.unit === unit);
    return `${unit} — ${lecture ? lecture.title : unit}`;
  };
  const safeImage = (url) => /^assets\/study\/img\/[^/]+$/.test(url || '') ? url : '';

  function buildControls() {
    if (activeSubject() === 'ent') {
      const questions = Array.isArray(window.ENTOSPEQuestions) ? window.ENTOSPEQuestions : [];
      const questionCount = questions.length;
      const pastCount = questions.filter((question) => question.kind === 'past').length;
      const extraCount = questions.filter((question) => question.kind === 'extra').length;
      controls.innerHTML = `<div class="study-controls__heading"><div><p class="study-eyebrow">ENT question bank</p><h2 class="study-controls__title">Separate MCQ / OSPE practice</h2></div><p class="study-controls__summary">${questionCount} questions (${pastCount} past, ${extraCount} additional) are available below. Some stems repeat in the original bank. These are questions, not OSCE station checklists.</p></div><button type="button" class="study-nav-button" data-go-ent-bank>Open ENT question bank ↓</button>`;
      return;
    }
    const lectureOptions = Array.from(new Set(allRecords().filter((item) => /^L\d\d$/.test(item.unit || '')).map((item) => item.unit))).sort();
    const itemCount = allRecords().length;
    controls.innerHTML = `
      <div class="study-controls__heading">
        <div><p class="study-eyebrow">Study desk</p><h2 class="study-controls__title">Browse and practice</h2></div>
        <p class="study-controls__summary">Answers and source explanations stay visible; filter by source type or lecture.</p>
      </div>
      <div class="study-controls__grid">
        <label class="study-field"><span>Study type</span><select id="minor-study-type" aria-label="Filter by study type">${Object.entries(TYPE_LABELS).map(([key, label]) => `<option value="${key}">${esc(label)}</option>`).join('')}</select></label>
        <label class="study-field"><span>Lecture</span><select id="minor-study-lecture" aria-label="Filter by lecture"><option value="">All ophthalmology lectures</option>${lectureOptions.map((unit) => `<option value="${esc(unit)}">${esc(getLectureLabel(unit))}</option>`).join('')}</select></label>
        <label class="study-field study-field--search"><span>Search this study set</span><input id="minor-study-search" type="search" placeholder="Search questions, explanations, images, or references" autocomplete="off" aria-label="Search study content"></label>
      </div>
      <div class="study-controls__meta"><span id="minor-study-result-count" aria-live="polite"></span><span>Ophthalmology only · ${itemCount.toLocaleString()} review items · ${reviewNoteCount()} review-source annotations.</span></div>`;

    controls.querySelector('#minor-study-type').addEventListener('change', (event) => {
      state.type = event.currentTarget.value;
      state.position = 0;
      state.choice = null;
      refresh();
    });
    controls.querySelector('#minor-study-lecture').addEventListener('change', (event) => {
      state.unit = event.currentTarget.value;
      state.position = 0;
      state.choice = null;
      refresh();
    });
    controls.querySelector('#minor-study-search').addEventListener('input', (event) => {
      state.query = event.currentTarget.value.trim();
      state.position = 0;
      state.choice = null;
      refresh();
    });
    updateControls();
  }

  function updateControls() {
    const type = controls.querySelector('#minor-study-type');
    const lecture = controls.querySelector('#minor-study-lecture');
    if (type) type.value = state.type;
    if (lecture) {
      lecture.value = state.unit;
    }
  }

  function filteredRecords() {
    const needle = norm(state.query);
    return allRecords().filter((record) => {
      if (activeSubject() === 'ent' ? record.subject !== 'ent' : record.subject !== 'ophthalmology') return false;
      if (state.type !== 'all' && record.type !== state.type) return false;
      if (state.unit && record.unit !== state.unit) return false;
      return !needle || norm(flatten(record)).includes(needle);
    });
  }

  function sourceTag(text) {
    return `<span class="study-source">${esc(text || 'Original study source')}</span>`;
  }

  function imageFigure(path, alt, caption) {
    const src = safeImage(path);
    if (!src) return '';
    return `<figure class="study-figure"><img src="${esc(src)}" alt="${esc(alt || caption || 'Study image')}" loading="lazy"><figcaption>${esc(caption || alt || '')}</figcaption></figure>`;
  }

  function sentenceAudioButton(english, arabic, label) {
    if (!english) return '';
    const availableArabic = arabic || '';
    return `<button type="button" class="study-sentence-audio" data-study-speech-en="${esc(english)}" data-study-speech-ar="${esc(availableArabic)}" aria-label="Read ${esc(label)} in English${availableArabic ? ' then Arabic' : ''}">${availableArabic ? 'Hear English + Arabic' : 'Hear English'}</button>`;
  }

  function renderCard(record) {
    const choices = (record.options || []).map((option, index) => {
      const letter = String.fromCharCode(65 + index);
      const chosen = state.choice === letter;
      const correct = record.correctLetter === letter;
      const classes = ['study-choice'];
      if (correct) classes.push('is-correct');
      if (chosen && !correct) classes.push('is-incorrect');
      return `<button type="button" class="${classes.join(' ')}" data-choice="${letter}" aria-pressed="${chosen}" aria-label="Select choice ${letter}: ${esc(option)}"><span class="study-choice__letter">${letter}</span><span>${esc(option)}</span></button>`;
    }).join('');
    const feedback = state.choice ? `<p class="study-choice-feedback ${state.choice === record.correctLetter ? 'is-correct' : 'is-incorrect'}" role="status">${state.choice === record.correctLetter ? 'Correct.' : 'Not quite.'} Source answer: <strong>${esc(record.answer || record.correctLetter || 'Not specified')}</strong>${record.explanation ? ' The source explanation below covers the answer.' : ' No source rationale is available for this item.'}</p>` : '';
    return `<article class="study-record study-record--card">
      <header class="study-record__header"><div><p class="study-eyebrow">${esc(record.unit || 'Study card')}${record.subtype ? ` · ${esc(record.subtype)}` : ''}</p><h2 data-study-speech-en="${esc(record.prompt)}" data-study-speech-ar="${esc(record.promptArabic || '')}">${esc(record.prompt || record.title)}</h2>${record.promptArabic ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(record.promptArabic)}</p>${sentenceAudioButton(record.prompt, record.promptArabic, 'question')}` : ''}</div>${sourceTag(record.sourceLabel)}</header>
      ${record.options && record.options.length ? `<section class="study-section"><h3>Choose an answer</h3><div class="study-choices">${choices}</div>${feedback}</section>` : ''}
      <section class="study-answer"><h3>Answer</h3><p data-study-speech-en="${esc(record.answer || '')}" data-study-speech-ar="${esc(record.answerArabic || '')}">${esc(record.answer || 'No answer text was included in the source.')}</p>${record.answerArabic ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(record.answerArabic)}</p>${sentenceAudioButton(record.answer, record.answerArabic, 'answer')}` : ''}</section>
      <section class="study-explanation"><h3>Source explanation</h3><p data-study-speech-en="${esc(record.explanation || '')}">${esc(record.explanation || 'No explanation was included in the source for this item.')}</p></section>
      ${record.examCue ? `<aside class="study-cue"><h3>Exam cue</h3><p>${esc(record.examCue)}</p></aside>` : ''}
      ${record.vocabulary && record.vocabulary.length ? `<section class="study-section"><h3>Vocabulary</h3><ul>${record.vocabulary.map((v) => `<li><strong>${esc(v.w || '')}</strong>${v.ar ? ` <span lang="ar" dir="rtl">${esc(v.ar)}</span>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${record.image ? imageFigure(record.image, record.imageCaption || record.prompt, record.imageCaption || '') : ''}
    </article>`;
  }

  function renderLecture(record) {
    const sections = (record.sections || []).map((section) => `<section class="study-lecture-section"><h3 data-study-speech-en="${esc(section.heading || '')}" data-study-speech-ar="${esc(section.heading_ar || '')}">${esc(section.heading || '')}${section.heading_ar ? ` <span class="study-arabic-inline" lang="ar" dir="rtl">${esc(section.heading_ar)}</span>` : ''}</h3><ol>${(section.points || []).map((point) => `<li><p data-study-speech-en="${esc(point.en || '')}" data-study-speech-ar="${esc(point.ar || '')}">${esc(point.en || '')}</p>${point.ar ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(point.ar)}</p>` : ''}${point.tag ? `<span class="study-point-tag">${esc(point.tag)}</span>` : ''}</li>`).join('')}</ol></section>`).join('');
    const extras = (record.extras || []).map((item) => `<li><strong>${item.page ? `p. ${esc(item.page)} · ` : ''}${esc(item.version || 'Source note')}</strong><p data-study-speech-en="${esc(item.note || '')}" data-study-speech-ar="${esc(item.ar || '')}">${esc(item.note || '')}</p>${item.ar ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(item.ar)}</p>` : ''}</li>`).join('');
    const images = (record.images || []).map((item) => imageFigure(item.image, item.title || item.diagnosis || record.title, item.title || item.diagnosis || '')).join('');
    return `<article class="study-record study-record--lecture"><header class="study-record__header"><div><p class="study-eyebrow">${esc(record.unit)} · Main points</p><h2>${esc(record.title)}</h2>${record.titleArabic ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(record.titleArabic)}</p>` : ''}</div>${sourceTag(record.sourceLabel)}</header>${sections}${extras ? `<section class="study-lecture-section"><h3>Review-source annotations</h3><p>Page and version refer to the review source, not necessarily the previous-cohort archive.</p><ul class="study-source-notes">${extras}</ul></section>` : ''}${images ? `<section class="study-image-grid" aria-label="Lecture images">${images}</section>` : ''}</article>`;
  }

  function renderVisual(record) {
    const image = imageFigure(record.image, record.title || record.diagnosis, record.imageSource || record.title || '');
    const detail = (heading, body) => body ? `<section class="study-section"><h3>${heading}</h3><p>${esc(body)}</p></section>` : '';
    return `<article class="study-record study-record--visual"><header class="study-record__header"><div><p class="study-eyebrow">${esc(record.unit || record.category || 'Visual station')}</p><h2>${esc(record.title || record.diagnosis)}</h2>${record.titleArabic ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(record.titleArabic)}</p>` : ''}</div>${sourceTag(record.sourceLabel)}</header>${image}${detail('Diagnosis', record.diagnosis)}${detail('How to identify', record.howToIdentify)}${detail('Treatment or use', record.treatmentOrUse)}${detail('OSCE pearl', record.pearl)}</article>`;
  }

  function renderReference(record) {
    if (record.subtype === 'comparison') {
      const headers = (record.headers || []).map((head) => `<th scope="col">${esc(head)}</th>`).join('');
      const rows = (record.rows || []).map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('');
      return `<article class="study-record study-record--reference"><header class="study-record__header"><div><p class="study-eyebrow">Comparison table</p><h2>${esc(record.title)}</h2></div>${sourceTag(record.sourceLabel)}</header><div class="study-table-wrap"><table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table></div></article>`;
    }
    if (record.subtype === 'number') return `<article class="study-record study-record--reference"><header class="study-record__header"><div><p class="study-eyebrow">${esc(record.unit || 'Quick reference')}</p><h2>${esc(record.title)}</h2></div>${sourceTag(record.sourceLabel)}</header><p class="study-number-value">${esc(record.value)}</p><p>${esc(record.label)}</p>${record.labelArabic ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(record.labelArabic)}</p>` : ''}</article>`;
    if (record.subtype === 'confusable') return `<article class="study-record study-record--reference"><header class="study-record__header"><div><p class="study-eyebrow">${esc(record.unit || 'Quick reference')} · Confusable terms</p><h2>${esc(record.title)}</h2></div>${sourceTag(record.sourceLabel)}</header><section class="study-section"><h3>Distinction</h3><p>${esc(record.explanation)}</p>${record.explanationArabic ? `<p class="study-arabic" lang="ar" dir="rtl">${esc(record.explanationArabic)}</p>` : ''}</section>${record.trap ? `<aside class="study-cue"><h3>Common trap</h3><p>${esc(record.trap)}</p></aside>` : ''}</article>`;
    return `<article class="study-record study-record--reference"><header class="study-record__header"><div><p class="study-eyebrow">${esc(record.unit || 'Quick reference')} · Mnemonic</p><h2>${esc(record.title)}</h2></div>${sourceTag(record.sourceLabel)}</header><p>${esc(record.body || record.speak || '')}</p></article>`;
  }

  function getSpeechParts(record) {
    const english = [];
    const arabic = [];
    const add = (target, value) => { if (value && String(value).trim()) target.push(String(value).trim()); };
    if (record.type === 'card') {
      add(english, record.prompt); (record.options || []).forEach((v) => add(english, v)); add(english, `Answer: ${record.answer}`); add(english, `Explanation: ${record.explanation}`); add(english, record.examCue);
      add(arabic, record.promptArabic); add(arabic, record.answerArabic);
    } else if (record.type === 'lecture') {
      add(english, record.title); (record.sections || []).forEach((s) => { add(english, s.heading); (s.points || []).forEach((p) => add(english, p.en)); });
      add(arabic, record.titleArabic); (record.sections || []).forEach((s) => { add(arabic, s.heading_ar); (s.points || []).forEach((p) => add(arabic, p.ar)); });
    } else if (record.type === 'visual') {
      [record.title, record.diagnosis, record.howToIdentify, record.treatmentOrUse, record.pearl].forEach((v) => add(english, v)); add(arabic, record.titleArabic);
    } else {
      [record.title, record.value, record.label, record.explanation, record.trap, record.body].forEach((v) => add(english, v)); add(arabic, record.labelArabic); add(arabic, record.explanationArabic);
      (record.rows || []).forEach((row) => row.forEach((cell) => add(english, cell)));
    }
    return [...english.map((text) => ({ text, lang: 'en-US' })), ...arabic.map((text) => ({ text, lang: 'ar-SA' }))];
  }

  function splitForSpeech(text) {
    const sentences = String(text).replace(/\s+/g, ' ').match(/[^.!?؟]+[.!?؟]?/g) || [String(text)];
    const chunks = [];
    let current = '';
    for (const sentence of sentences) {
      const part = sentence.trim();
      if (!part) continue;
      if ((current + ' ' + part).trim().length > 190 && current) { chunks.push(current); current = ''; }
      if (part.length > 190) {
        for (let i = 0; i < part.length; i += 180) chunks.push(part.slice(i, i + 180));
      } else current = current ? `${current} ${part}` : part;
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function updateSpeechButton() {
    if (!speechButton) return;
    speechButton.textContent = state.speaking ? 'Stop reading' : 'Read this item aloud';
    speechButton.setAttribute('aria-pressed', state.speaking ? 'true' : 'false');
  }

  function stopSpeech(message) {
    state.utteranceToken += 1;
    if (state.speaking && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    state.speaking = false;
    updateSpeechButton();
    if (speechStatus && message) speechStatus.textContent = message;
  }

  function startSpeech(record, suppliedParts) {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      speechStatus.textContent = 'Speech synthesis is not available in this browser.';
      speechButton.disabled = true;
      return;
    }
    stopSpeech('Preparing speech…');
    const token = state.utteranceToken;
    const parts = suppliedParts || getSpeechParts(record);
    const items = parts.flatMap((part) => splitForSpeech(part.text).map((text) => ({ text, lang: part.lang })));
    if (!items.length) { speechStatus.textContent = 'No readable text is available for this item.'; return; }
    state.speaking = true;
    updateSpeechButton();
    speechStatus.textContent = 'Reading in English, then Arabic when Arabic source text is available.';
    let index = 0;
    const speakNext = () => {
      if (token !== state.utteranceToken || index >= items.length) {
        if (token === state.utteranceToken) stopSpeech('Finished reading.');
        return;
      }
      const part = items[index++];
      const utterance = new SpeechSynthesisUtterance(part.text);
      utterance.lang = part.lang;
      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find((item) => item.lang && item.lang.toLowerCase().startsWith(part.lang.slice(0, 2).toLowerCase()));
      if (voice) utterance.voice = voice;
      utterance.onend = speakNext;
      utterance.onerror = () => { if (token === state.utteranceToken) stopSpeech('Speech stopped or unavailable.'); };
      window.speechSynthesis.speak(utterance);
    };
    speakNext();
  }

  function bindContentActions(record) {
    content.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => {
      state.choice = button.getAttribute('data-choice');
      renderCurrent();
    }));
    content.querySelectorAll('img').forEach((image) => image.addEventListener('error', () => {
      const figure = image.closest('figure');
      if (figure) figure.classList.add('study-figure--missing');
      image.remove();
      const note = document.createElement('p');
      note.className = 'study-image-missing';
      note.textContent = 'The referenced local image could not be loaded.';
      if (figure) figure.appendChild(note);
    }, { once: true }));
    content.querySelectorAll('.study-sentence-audio').forEach((button) => button.addEventListener('click', () => {
      const parts = [{ text: button.getAttribute('data-study-speech-en') || '', lang: 'en-US' }];
      const arabic = button.getAttribute('data-study-speech-ar') || '';
      if (arabic) parts.push({ text: arabic, lang: 'ar-SA' });
      startSpeech(record, parts);
    }));
    if (speechButton) speechButton.onclick = () => state.speaking ? stopSpeech('Reading stopped.') : startSpeech(record);
  }

  function renderCurrent() {
    const record = state.matches[state.position];
    if (!record) {
      content.innerHTML = activeSubject() === 'ent'
        ? '<div class="study-empty"><h2>ENT questions are kept in their own bank</h2><p>No separate ENT flashcard or lecture-note set is included. Use the original MCQ/OSPE bank below; no OSCE checklist is implied.</p><button type="button" class="study-nav-button" data-go-ent-bank>Open ENT question bank ↓</button></div>'
        : '<div class="study-empty"><h2>No matching study items</h2><p>Try a different type, lecture, or search phrase.</p></div>';
      navigation.innerHTML = '<button type="button" class="study-nav-button" disabled>Previous</button><span class="study-nav-count">0 / 0</span><button type="button" class="study-nav-button" disabled>Next</button><div class="study-audio-control"><button type="button" id="minor-study-audio" disabled>Read this item aloud</button><span id="minor-study-audio-status" class="study-audio-status"></span></div>';
      speechButton = navigation.querySelector('#minor-study-audio');
      speechStatus = navigation.querySelector('#minor-study-audio-status');
      return;
    }
    stopSpeech('');
    if (record.type === 'card') content.innerHTML = renderCard(record);
    else if (record.type === 'lecture') content.innerHTML = renderLecture(record);
    else if (record.type === 'visual') content.innerHTML = renderVisual(record);
    else content.innerHTML = renderReference(record);
    navigation.innerHTML = `<button type="button" class="study-nav-button" data-nav="previous" ${state.position <= 0 ? 'disabled' : ''}>Previous</button><span class="study-nav-count" aria-live="polite">${state.position + 1} / ${state.matches.length}<span>${esc(TYPE_LABELS[record.type] || record.type)}</span></span><button type="button" class="study-nav-button" data-nav="next" ${state.position >= state.matches.length - 1 ? 'disabled' : ''}>Next</button><div class="study-audio-control"><button type="button" id="minor-study-audio" aria-pressed="false">Read this item aloud</button><span id="minor-study-audio-status" class="study-audio-status" aria-live="polite">Uses built-in browser speech; no audio files are loaded.</span></div>`;
    speechButton = navigation.querySelector('#minor-study-audio');
    speechStatus = navigation.querySelector('#minor-study-audio-status');
    bindContentActions(record);
  }

  function refresh() {
    stopSpeech('');
    state.matches = filteredRecords();
    state.position = Math.max(0, Math.min(state.position, state.matches.length - 1));
    const count = controls.querySelector('#minor-study-result-count');
    if (count) count.textContent = `${state.matches.length.toLocaleString()} matching items`;
    renderCurrent();
  }

  function next() {
    if (state.position < state.matches.length - 1) { state.position += 1; state.choice = null; renderCurrent(); content.focus({ preventScroll: true }); }
  }
  function previous() {
    if (state.position > 0) { state.position -= 1; state.choice = null; renderCurrent(); content.focus({ preventScroll: true }); }
  }

  function init() {
    if (isInitialized) return true;
    controls = document.querySelector('#study-controls');
    content = document.querySelector('#study-content');
    navigation = document.querySelector('#study-navigation');
    if (!controls || !content || !navigation || !DATA) return false;
    content.setAttribute('tabindex', '0');
    content.setAttribute('aria-live', 'polite');
    content.setAttribute('aria-label', 'Current study item');
    buildControls();
    navigation.addEventListener('click', (event) => {
      if (event.target.closest('[data-nav="previous"]')) previous();
      if (event.target.closest('[data-nav="next"]')) next();
    });
    content.addEventListener('keydown', (event) => {
      if (event.target.closest('button, input, select, textarea, a')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); next(); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); previous(); }
    });
    content.addEventListener('dblclick', (event) => {
      const target = event.target.closest('[data-study-speech-en]');
      const record = state.matches[state.position];
      if (!target || !record) return;
      const english = target.getAttribute('data-study-speech-en') || '';
      const arabic = target.getAttribute('data-study-speech-ar') || '';
      if (!english) return;
      const parts = [{ text: english, lang: 'en-US' }];
      if (arabic) parts.push({ text: arabic, lang: 'ar-SA' });
      startSpeech(record, parts);
    });
    let touchStart = null;
    content.addEventListener('touchstart', (event) => {
      const touch = event.changedTouches[0];
      touchStart = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });
    content.addEventListener('touchend', (event) => {
      if (!touchStart) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStart.x;
      const dy = touch.clientY - touchStart.y;
      if (Math.abs(dx) > 65 && Math.abs(dy) < 75) dx < 0 ? next() : previous();
      touchStart = null;
    }, { passive: true });
    document.addEventListener('studio:view', (event) => {
      if (event.detail && event.detail.view !== 'study') stopSpeech('Reading stopped.');
    });
    document.addEventListener('studio:subject-change', () => {
      state.type = 'all'; state.unit = ''; state.query = ''; state.position = 0; state.choice = null;
      buildControls();
      refresh();
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('[data-go-ent-bank]')) return;
      const bank = document.querySelector('#original-ospe-bank');
      if (bank) bank.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    isInitialized = true;
    refresh();
    window.dispatchEvent(new CustomEvent('minor-study:ready', { detail: { counts: DATA.counts } }));
    return true;
  }

  window.MinorStudy = Object.freeze({ init, next, previous, refresh, getCounts: () => ({ ...(DATA ? DATA.counts : {}) }), getState: () => ({ subject: activeSubject(), type: state.type, unit: state.unit, query: state.query, position: state.position, total: state.matches.length }) });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
