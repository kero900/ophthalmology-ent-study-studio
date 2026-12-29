(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const subjectSelect = $('#subject-select');
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  const stage = $('#question-stage');
  const notice = $('#page-notice');
  const appState = { subject: 'oph', mode: 'ospe', position: 0, answers: {}, records: [] };
  const answeredStore = (subject, mode) => `clinical-practice-v1:${subject}:${mode}`;
  const safelyRead = (key) => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) { return {}; }
  };
  const safelyWrite = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* Keep the session usable if storage is unavailable. */ }
  };
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const assetPath = (path) => String(path || '').replace(/^\.\.\//, '').replace(/^\.\//, '');
  const subjectName = () => appState.subject === 'ent' ? 'ENT' : 'Ophthalmology';
  const normalizeChoice = (option, index) => {
    if (typeof option === 'string') {
      const match = option.match(/^\s*([A-D])\s*[.)\-:]?\s*(.*)$/i);
      return { letter: match ? match[1].toUpperCase() : String.fromCharCode(65 + index), text: match ? match[2] : option };
    }
    return { letter: String(option.letter || String.fromCharCode(65 + index)).toUpperCase(), text: String(option.text || '') };
  };
  const keyFor = (record) => record.correctLetter || record.correct || '';

  function buildRecords() {
    const entQuestions = Array.isArray(window.ENTOSPEQuestions) ? window.ENTOSPEQuestions : [];
    if (appState.mode === 'ospe') {
      if (appState.subject === 'ent') {
        return entQuestions.filter((question) => question.image).map((question) => ({
          id: question.id,
          type: 'mcq-image',
          stem: question.stem,
          image: question.image,
          options: question.options || [],
          correct: question.keyStatus === 'source-marked' ? (question.correct || '') : '',
          explanation: question.explanationAr || '',
          evidence: question.answerEvidence || '',
          source: question.source || 'ENT question archive',
          page: question.sourcePage || '',
          lecture: question.lectureReference || '',
        }));
      }
      const official = Array.isArray(window.OSCE_VISUAL_DATA) ? window.OSCE_VISUAL_DATA : [];
      return official.filter((item) => item.isOfficialOspe).map((item, index) => ({
        id: `oph-official-ospe-${item.cardId || item.file || index + 1}`,
        type: 'visual',
        number: index + 1,
        page: item.ospePage || '',
        section: item.ospeSection || '',
        image: item.src || (item.file ? `../assets/study/img/${item.file}` : ''),
        answer: item.title || item.diagnosis || '',
        answerArabic: item.title_ar || '',
        identify: item.how_to_identify || '',
        use: item.treatment_or_use || '',
        pearl: item.osce_pearl || '',
        source: item.category || 'Official OSPE image set',
      }));
    }

    if (appState.subject === 'ent') {
      return entQuestions.map((question) => ({
        id: question.id,
        type: 'mcq',
        stem: question.stem,
        image: question.image || '',
        options: question.options || [],
        correct: question.keyStatus === 'source-marked' ? (question.correct || '') : '',
        explanation: question.explanationAr || '',
        evidence: question.answerEvidence || '',
        source: question.source || 'ENT question archive',
        page: question.sourcePage || '',
        lecture: question.lectureReference || '',
      }));
    }
    const studyRecords = window.MINOR_STUDY_DATA && Array.isArray(window.MINOR_STUDY_DATA.records) ? window.MINOR_STUDY_DATA.records : [];
    return studyRecords.filter((record) => record.subject === 'ophthalmology' && record.type === 'card' && record.subtype === 'mcq' && Array.isArray(record.options) && record.options.length).map((record) => ({
      id: `oph-mcq-${record.id}`,
      type: 'mcq',
      stem: record.prompt || record.title || '',
      image: record.image || '',
      options: record.options,
      correct: record.correctLetter || '',
      explanation: record.explanation || '',
      explanationArabic: record.explanationArabic || '',
      examCue: record.examCue || '',
      source: record.sourceLabel || record.lectureTitle || 'Ophthalmology question set',
      page: record.sourcePage || '',
      lecture: record.lectureTitle || '',
    }));
  }

  function activeSaved() {
    const data = safelyRead(answeredStore(appState.subject, appState.mode));
    appState.position = Math.max(0, Math.min(Number(data.position) || 0, Math.max(0, appState.records.length - 1)));
    appState.answers = data.answers && typeof data.answers === 'object' ? data.answers : {};
  }

  function saveProgress() {
    safelyWrite(answeredStore(appState.subject, appState.mode), { position: appState.position, answers: appState.answers });
  }

  function setMode(mode) {
    appState.mode = mode === 'mcq' ? 'mcq' : 'ospe';
    modeButtons.forEach((button) => {
      const selected = button.dataset.mode === appState.mode;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    appState.records = buildRecords();
    activeSaved();
    notice.textContent = '';
    render();
  }

  function setSubject(subject) {
    appState.subject = subject === 'ent' ? 'ent' : 'oph';
    const params = new URLSearchParams(window.location.search);
    params.set('mode', appState.mode);
    params.set('subject', appState.subject);
    history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
    subjectSelect.value = appState.subject;
    appState.records = buildRecords();
    activeSaved();
    notice.textContent = '';
    render();
  }

  function updateProgress(record) {
    const total = appState.records.length;
    const current = total ? appState.position + 1 : 0;
    $('#practice-position').textContent = total ? `${appState.mode === 'ospe' ? 'المحطة' : 'السؤال'} ${current} من ${total}` : 'لا توجد أسئلة';
    $('#question-number').textContent = total ? `${current} / ${total}` : '0 / 0';
    $('#jump-number').max = String(total);
    const visual = appState.mode === 'ospe' && appState.subject === 'oph';
    const reviewed = appState.records.filter((item) => visual
      ? Boolean(appState.answers[item.id]?.revealed)
      : Boolean(appState.answers[item.id]?.checked)).length;
    const bar = document.querySelector('.progress-track');
    const fill = $('#progress-fill');
    const percent = total ? Math.round(reviewed * 100 / total) : 0;
    bar.setAttribute('aria-valuenow', String(percent));
    bar.setAttribute('aria-valuetext', `${reviewed} من ${total} · ${percent}%`);
    fill.style.width = `${percent}%`;
    if (visual) {
      const knew = appState.records.filter((item) => appState.answers[item.id]?.rating === 'knew').length;
      const review = appState.records.filter((item) => appState.answers[item.id]?.rating === 'review').length;
      $('#practice-progress-text').textContent = `${total} صورة OSPE · راجعت: ${reviewed} · عرفتها: ${knew} · أراجعها: ${review}`;
    } else {
      const checked = appState.records.filter((item) => appState.answers[item.id]?.checked);
      const graded = checked.filter((item) => keyFor(item));
      const correct = graded.filter((item) => appState.answers[item.id]?.selected === keyFor(item)).length;
      const unkeyed = checked.length - graded.length;
      $('#practice-progress-text').textContent = `${total} سؤالًا · أُجيب عنها: ${checked.length}${graded.length ? ` · صحيح: ${correct} من ${graded.length}` : ''}${unkeyed ? ` · بلا مفتاح موثّق: ${unkeyed}` : ''}`;
    }
  }

  function imageMarkup(record, alt) {
    if (!record.image) return '';
    return `<figure class="question-image-wrap"><img class="question-image" src="${escapeHtml(assetPath(record.image))}" alt="${escapeHtml(alt)}" loading="eager" decoding="async"><figcaption class="image-label"><span>${escapeHtml(alt)}</span><button class="image-enlarge" type="button" data-enlarge-image>تكبير الصورة</button></figcaption></figure>`;
  }

  function sourceLine(record) {
    const parts = [record.source, record.page ? `page ${record.page}` : '', record.lecture].filter(Boolean);
    return parts.join(' · ');
  }

  function renderVisual(record, saved) {
    const visibleAnswer = Boolean(saved.revealed);
    const answerPanel = visibleAnswer ? `<section class="feedback-panel" aria-label="إجابة المحطة">
      <h3>الإجابة المحفوظة في أطلس OSPE</h3>
      <p class="feedback-answer">${escapeHtml(record.answer)}</p>
      ${record.answerArabic ? `<p>${escapeHtml(record.answerArabic)}</p>` : ''}
      ${record.identify ? `<p><strong>How to identify:</strong> ${escapeHtml(record.identify)}</p>` : ''}
      ${record.use ? `<p><strong>Use / clinical relevance:</strong> ${escapeHtml(record.use)}</p>` : ''}
      ${record.pearl ? `<p><strong>OSPE note:</strong> ${escapeHtml(record.pearl)}</p>` : ''}
      <p class="feedback-source">${escapeHtml(sourceLine(record))}</p>
    </section>
    <div class="self-rating" aria-label="قيّم إجابتك">
      <button class="self-rate ${saved.rating === 'knew' ? 'is-selected' : ''}" type="button" data-rating="knew">عرفتها</button>
      <button class="self-rate ${saved.rating === 'review' ? 'is-selected' : ''}" type="button" data-rating="review">أحتاج أراجعها</button>
    </div>` : `<div class="answer-actions"><button class="primary-action" type="button" data-reveal>أظهر الإجابة والشرح</button></div>`;
    return `<article class="question-card">
      <div class="question-topline"><span class="source-chip">عملي مصوّر · OSPE</span><span class="kind-chip">Ophthalmology</span></div>
      <p class="ospe-prompt">ما اسم الصورة أو الجهاز؟ فكّر في طريقة تمييزه واستخدامه قبل كشف الإجابة.</p>
      ${imageMarkup(record, `صورة المحطة العملية ${record.number}`)}
      ${answerPanel}
    </article>`;
  }

  function renderMcq(record, saved, mode) {
    const choices = (record.options || []).map(normalizeChoice);
    const correct = keyFor(record);
    const checked = Boolean(saved.checked);
    const selected = saved.selected || '';
    const optionsMarkup = choices.map((choice) => {
      let classes = 'answer-choice';
      if (selected === choice.letter) classes += ' is-selected';
      if (checked && correct && choice.letter === correct) classes += ' is-key';
      if (checked && correct && selected === choice.letter && selected !== correct) classes += ' is-wrong';
      return `<button type="button" class="${classes}" data-choice="${escapeHtml(choice.letter)}" aria-pressed="${selected === choice.letter}" ${checked ? 'disabled' : ''}><span class="choice-letter">${escapeHtml(choice.letter)}</span><span class="answer-choice-text">${escapeHtml(choice.text)}</span></button>`;
    }).join('');
    let feedback = '';
    if (checked && correct) {
      const keyOption = choices.find((choice) => choice.letter === correct);
      const isCorrect = selected === correct;
      feedback = `<section class="feedback-panel" aria-live="polite"><h3>${isCorrect ? 'إجابة صحيحة' : 'راجع الإجابة'}</h3><p class="feedback-answer">الإجابة الصحيحة: ${escapeHtml(correct)} — ${escapeHtml(keyOption ? keyOption.text : '')}</p>${record.explanation ? `<p class="feedback-explanation">${escapeHtml(record.explanation)}</p>` : ''}${record.explanationArabic ? `<p dir="rtl">${escapeHtml(record.explanationArabic)}</p>` : ''}${record.evidence ? `<p>${escapeHtml(record.evidence)}</p>` : ''}${record.examCue ? `<p><strong>Exam cue:</strong> ${escapeHtml(record.examCue)}</p>` : ''}<p class="feedback-source">${escapeHtml(sourceLine(record))}</p></section>`;
    } else if (checked) {
      feedback = `<section class="feedback-panel is-unknown" aria-live="polite"><h3>لا يوجد مفتاح موثّق لهذا السؤال</h3><p>لن تُحسب إجابتك صوابًا أو خطأً. احتفظت بمكان السؤال ومحتوى المصدر كما هو.</p>${record.evidence ? `<p>${escapeHtml(record.evidence)}</p>` : ''}<p class="feedback-source">${escapeHtml(sourceLine(record))}</p></section>`;
    }
    const action = !checked ? `<div class="answer-actions"><button class="primary-action" type="button" data-check ${selected ? '' : 'disabled'}>تحقق من إجابتي</button></div>` : '';
    const retry = checked ? '<div class="answer-actions"><button class="secondary-action" type="button" data-retry>أعد محاولة هذا السؤال</button></div>' : '';
    return `<article class="question-card">
      <div class="question-topline"><span class="source-chip">${mode === 'ospe' ? 'عملي مصوّر · OSPE' : 'اختيار من متعدد · MCQ'}</span><span class="kind-chip">${escapeHtml(record.lecture || record.topic || subjectName())}</span></div>
      <h2 class="question-title" lang="en" dir="ltr">${escapeHtml(record.stem || 'Question prompt not available.')}</h2>
      ${imageMarkup(record, mode === 'ospe' ? 'صورة سؤال عملي من أرشيف ENT' : 'صورة مرفقة بالسؤال')}
      <div class="answer-options" role="group" aria-label="خيارات الإجابة">${optionsMarkup}</div>
      ${action}${feedback}${retry}
    </article>`;
  }

  function render() {
    const total = appState.records.length;
    const previous = $('#previous-question');
    const next = $('#next-question');
    previous.disabled = appState.position <= 0 || total === 0;
    next.disabled = appState.position >= total - 1 || total === 0;
    const record = appState.records[appState.position];
    updateProgress(record);
    if (!record) {
      const msg = appState.mode === 'ospe' && appState.subject === 'ent' ? 'لا توجد صور عملية في بنك ENT الحالي.' : 'لم توجد أسئلة مطابقة في الملفات المحفوظة.';
      stage.innerHTML = `<div class="empty-card"><h2>لا توجد أسئلة هنا</h2><p>${escapeHtml(msg)}</p></div>`;
      return;
    }
    const saved = appState.answers[record.id] || {};
    stage.innerHTML = appState.mode === 'ospe' && appState.subject === 'oph'
      ? renderVisual(record, saved)
      : renderMcq(record, saved, appState.mode);
    stage.setAttribute('aria-labelledby', appState.mode === 'mcq' ? 'mode-mcq' : 'mode-ospe');
    stage.querySelectorAll('[data-enlarge-image]').forEach((button) => button.addEventListener('click', () => {
      const source = button.closest('figure')?.querySelector('img');
      const dialog = $('#image-dialog');
      const preview = $('#image-dialog-preview');
      if (!source || !dialog || !preview) return;
      preview.src = source.currentSrc || source.src;
      preview.alt = source.alt;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }));
    stage.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => {
      const current = appState.answers[record.id] || {};
      appState.answers[record.id] = { ...current, selected: button.dataset.choice, checked: false };
      notice.textContent = '';
      saveProgress();
      render();
    }));
    const checkButton = stage.querySelector('[data-check]');
    if (checkButton) checkButton.addEventListener('click', () => {
      const current = appState.answers[record.id] || {};
      if (!current.selected) { notice.textContent = 'اختر إجابة أولًا.'; return; }
      appState.answers[record.id] = { ...current, checked: true };
      notice.textContent = '';
      saveProgress();
      render();
    });
    const retryButton = stage.querySelector('[data-retry]');
    if (retryButton) retryButton.addEventListener('click', () => {
      delete appState.answers[record.id];
      saveProgress();
      render();
    });
    const reveal = stage.querySelector('[data-reveal]');
    if (reveal) reveal.addEventListener('click', () => {
      const current = appState.answers[record.id] || {};
      appState.answers[record.id] = { ...current, revealed: true };
      saveProgress();
      render();
    });
    stage.querySelectorAll('[data-rating]').forEach((button) => button.addEventListener('click', () => {
      const current = appState.answers[record.id] || {};
      appState.answers[record.id] = { ...current, revealed: true, rating: button.dataset.rating };
      saveProgress();
      render();
    }));
  }

  function move(delta) {
    const next = appState.position + delta;
    if (next < 0 || next >= appState.records.length) return;
    appState.position = next;
    saveProgress();
    notice.textContent = '';
    render();
    stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function start() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('subject') === 'ent') appState.subject = 'ent';
    subjectSelect.value = appState.subject;
    appState.mode = params.get('mode') === 'mcq' ? 'mcq' : 'ospe';
    appState.records = buildRecords();
    modeButtons.forEach((button) => {
      const active = button.dataset.mode === appState.mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    activeSaved();
    subjectSelect.addEventListener('change', () => setSubject(subjectSelect.value));
    modeButtons.forEach((button) => button.addEventListener('click', () => {
      const params = new URLSearchParams(window.location.search);
      params.set('mode', button.dataset.mode);
      params.set('subject', appState.subject);
      history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
      setMode(button.dataset.mode);
    }));
    $('#previous-question').addEventListener('click', () => move(-1));
    $('#next-question').addEventListener('click', () => move(1));
    $('#jump-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const input = $('#jump-number');
      const target = Number(input.value);
      if (!Number.isInteger(target) || target < 1 || target > appState.records.length) {
        notice.textContent = `اختر رقمًا من 1 إلى ${appState.records.length}.`;
        return;
      }
      appState.position = target - 1;
      saveProgress();
      notice.textContent = '';
      input.value = '';
      input.closest('details').open = false;
      render();
      stage.focus({preventScroll: true});
      stage.scrollIntoView({behavior:'smooth',block:'start'});
    });
    const dialog = $('#image-dialog');
    const dialogClose = $('#image-dialog-close');
    if (dialog && dialogClose) {
      const closeDialog = () => {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      };
      dialogClose.addEventListener('click', closeDialog);
      dialog.addEventListener('click', (event) => { if (event.target === dialog) closeDialog(); });
    }
    modeButtons.forEach((button, index) => button.addEventListener('keydown', (event) => {
      const nextIndex = event.key === 'ArrowLeft' ? index + 1 : event.key === 'ArrowRight' ? index - 1 : -1;
      if (nextIndex < 0 || nextIndex >= modeButtons.length) return;
      event.preventDefault();
      modeButtons[nextIndex].focus();
      modeButtons[nextIndex].click();
    }));
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
