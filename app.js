/* Minor Clinical Studio: local navigation and spelling practice. */
(() => {
  'use strict';
  const dictionary = {
    ophthalmology: { parts:['oph','thal','mology'], say:['off','thal','mology'] },
    glaucoma: { parts:['glau','co','ma'], say:['glaw','co','ma'] },
    cataract: { parts:['cat','a','ract'], say:['cat','a','ract'] },
    conjunctivitis: { parts:['con','juncti','vitis'], say:['con','juncti','vitis'] },
    keratitis: { parts:['kera','ti','tis'], say:['kera','tie','tis'] },
    uveitis: { parts:['u','vei','tis'], say:['you','vee','tis'] },
    retinopathy: { parts:['retino','pa','thy'], say:['retino','pa','thy'] },
    ophthalmoscope: { parts:['oph','thalmo','scope'], say:['off','thalmo','scope'] },
    astigmatism: { parts:['a','stigma','tism'], say:['a','stigma','tism'] },
    hypermetropia: { parts:['hyper','metro','pia'], say:['hyper','metro','pia'] },
    myopia: { parts:['my','o','pia'], say:['my','o','pia'] },
    strabismus: { parts:['stra','bis','mus'], say:['stra','bis','mus'] },
    chalazion: { parts:['cha','la','zion'], say:['ka','lay','zee-on'] },
    blepharitis: { parts:['bleph','ari','tis'], say:['blef','a-ry','tis'] },
    papilledema: { parts:['papill','ede','ma'], say:['papill','ede','ma'] },
    dacryocystitis: { parts:['dacryo','cyst','itis'], say:['dak-ree-oh','sist','eye-tis'] },
    nystagmus: { parts:['nys','tag','mus'], say:['nis','tag','mus'] },
    presbyopia: { parts:['pres','by','opia'], say:['pres','bee','opia'] },
    iridocyclitis: { parts:['irido','cycl','itis'], say:['irido','sigh-cl','eye-tis'] },
    exophthalmos: { parts:['ex','ophthal','mos'], say:['ex','off-thal','mos'] }
  };
  let activeView = 'dashboard';
  let activeSubject = 'oph';
  function syncSubject(subject, notify = true) {
    activeSubject = subject === 'ent' ? 'ent' : 'oph';
    window.ClinicalStudioSubject = activeSubject;
    const name = activeSubject === 'ent' ? 'ENT' : 'Ophthalmology';
    const picker = document.getElementById('discipline-switch');
    if (picker) picker.value = activeSubject;
    const eyebrow = document.getElementById('topbar-eyebrow');
    if (eyebrow) eyebrow.textContent = `${name.toUpperCase()} LIBRARY`;
    const toolsSubject = document.getElementById('study-tools-subject');
    if (toolsSubject) toolsSubject.textContent = name.toUpperCase();
    const morningLink = document.getElementById('morning-review-nav');
    if (morningLink) morningLink.hidden = activeSubject !== 'oph';
    document.querySelectorAll('[data-practice-mode]').forEach(link => {
      const mode = link.dataset.practiceMode === 'mcq' ? 'mcq' : 'ospe';
      link.setAttribute('href', `./practice.html?mode=${mode}&subject=${activeSubject}`);
    });
    const welcomeIntro = document.getElementById('welcome-intro');
    if (welcomeIntro) welcomeIntro.textContent = `Open the ${name} lecture archive, then move into focused question review whenever you’re ready.`;
    const libraryIntro = document.getElementById('library-page-intro');
    if (libraryIntro) libraryIntro.textContent = activeSubject === 'ent'
      ? 'Browse ENT slide pages and separately indexed original PDFs. Topic coverage is shown below; this archive is not a complete syllabus.'
      : 'Browse Ophthalmology archive pages and separately indexed original lecture files. Previous-cohort notes and review-source annotations are labeled separately.';
    const studyIntro = document.getElementById('study-page-intro');
    if (studyIntro) studyIntro.textContent = activeSubject === 'ent'
      ? 'Practice from the separate ENT MCQ/OSPE bank. The included questions are not OSCE stations or checklists.'
      : 'Practice Ophthalmology review cards and original OSPE questions from separate source sets; preserved answers and explanations stay visible.';
    if (notify) document.dispatchEvent(new CustomEvent('studio:subject-change', { detail: { subject: activeSubject } }));
    const counts = window.LectureLibrary && window.LectureLibrary.counts ? window.LectureLibrary.counts(activeSubject) : null;
    const countLabel = document.getElementById('topbar-lecture-count');
    if (countLabel && counts) {
      const sourceText = counts.sourcePdfs ? ` · ${counts.sourcePdfs} source PDFs` : '';
      countLabel.textContent = `${counts.lectures} lectures · ${counts.pages.toLocaleString()} pages${sourceText}`;
    }
  }
  function selectView(view) {
    const section = document.getElementById('view-' + view);
    if (!section) return;
    activeView = view;
    document.querySelectorAll('[id^="view-"]').forEach(el => { el.hidden = el !== section; });
    const current = document.getElementById('topbar-current');
    if (current) current.textContent = ({dashboard:'Overview',library:'Lecture library',study:'Study room',spelling:'Spelling practice'})[view] || view;
    document.querySelectorAll('[data-view]').forEach(el => {
      const on = el.dataset.view === view;
      el.classList.toggle('is-active', on);
      if (el.closest('nav')) {
        if (on) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
      }
    });
    window.scrollTo({top:0, behavior:'smooth'});
    document.dispatchEvent(new CustomEvent('studio:view', {detail:{view}}));
  }
  function speak(text, lang='en-US', onEnd) {
    if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) {
      const n = document.getElementById('app-notice');
      if (n) n.textContent = 'الصوت غير متاح في هذا المتصفح.';
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang; utterance.rate = 0.82;
    const voices = speechSynthesis.getVoices();
    const match = voices.find(v => v.lang.toLowerCase().startsWith(lang.toLowerCase())) || voices.find(v => v.lang.toLowerCase().startsWith(lang.slice(0,2).toLowerCase()));
    if (match) utterance.voice = match;
    if (onEnd) utterance.onend = onEnd;
    speechSynthesis.speak(utterance);
  }
  function say(text) { if ('speechSynthesis' in window) speechSynthesis.cancel(); speak(text); }
  function splitApprox(word) {
    if (word.length < 3) return null;
    const groups = [...word.matchAll(/[aeiouy]+/gi)];
    if (groups.length >= 3) {
      const first = groups[Math.max(0,Math.floor(groups.length/3)-1)];
      const second = groups[Math.max(1,Math.floor(groups.length*2/3)-1)];
      let a = first.index + first[0].length, b = second.index + second[0].length;
      a = Math.max(1, Math.min(a, word.length-2)); b = Math.max(a+1, Math.min(b, word.length-1));
      return [word.slice(0,a), word.slice(a,b), word.slice(b)];
    }
    const a=Math.max(1,Math.floor(word.length/3)), b=Math.max(a+1,Math.floor(word.length*2/3));
    return [word.slice(0,a), word.slice(a,b), word.slice(b)];
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if(cls)e.className=cls; if(text!==undefined)e.textContent=text; return e; };
  function renderSpelling(input) {
    const target=document.getElementById('spelling-result'); if(!target) return;
    target.replaceChildren();
    const word=input.trim().replace(/[^a-zA-Z]/g,'');
    if (!word || word.length < 3) { target.append(el('p','spelling-message','اكتب كلمة إنجليزية من ثلاثة أحرف على الأقل.')); return; }
    const item=dictionary[word.toLowerCase()], parts=item ? item.parts : splitApprox(word);
    const wrapper=el('div','spell-result');
    wrapper.append(el('div','spell-eyebrow','YOUR WORD / كلمتك'));
    wrapper.append(el('h3','spell-word',word));
    const desc=el('p','spell-description',item ? 'اضغط على كل جزء لسماعه، ثم استمع للكلمة كاملة.' : 'تقسيم تقريبي للتهجئة؛ قد يختلف عن المقاطع الصوتية الفعلية. استمع للكلمة كاملة للتحقق.'); wrapper.append(desc);
    const row=el('div','spell-parts');
    parts.forEach((part,i)=>{const button=el('button','spell-part'); button.type='button'; button.setAttribute('aria-label',`Listen to part ${i+1}: ${part}`); button.append(el('small','',`0${i+1}`)); button.append(el('strong','',part)); button.append(el('span','','▶ استمع')); button.addEventListener('click',()=>say(item ? item.say[i] : part)); row.append(button);});
    wrapper.append(row);
    const actions=el('div','spell-actions');
    const whole=el('button','spell-action spell-action-primary','▶  الكلمة كاملة'); whole.type='button'; whole.addEventListener('click',()=>say(word));
    const sequence=el('button','spell-action','▶  الأجزاء بالتتابع'); sequence.type='button'; sequence.addEventListener('click',()=>{
      if(!('speechSynthesis' in window)) { speak(word); return; }
      speechSynthesis.cancel();
      let i=0; const next=()=>{if(i<parts.length){const text=item?item.say[i]:parts[i];i++;speak(text,'en-US',next);}}; next();
    });
    actions.append(whole,sequence); wrapper.append(actions);
    const practice=el('div','spell-write-practice');
    const practiceLabel=el('label','','Write the word / اكتب الكلمة');
    practiceLabel.htmlFor='spell-write-input';
    const practiceRow=el('div','spelling-input-row');
    const practiceInput=el('input'); practiceInput.id='spell-write-input'; practiceInput.type='text'; practiceInput.autocomplete='off'; practiceInput.spellcheck=false;
    const check=el('button','spell-action','Check spelling / تحقّق'); check.type='button';
    const feedback=el('p','spelling-message'); feedback.setAttribute('role','status'); feedback.setAttribute('aria-live','polite');
    check.addEventListener('click',()=>{
      const answer=practiceInput.value.trim();
      feedback.textContent=!answer ? 'اكتب الكلمة أولًا.' : answer.toLowerCase()===word.toLowerCase() ? 'Correct ✓' : `Try again. Correct spelling: ${word}`;
    });
    practiceInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();check.click();}});
    practiceRow.append(practiceInput,check); practice.append(practiceLabel,practiceRow,feedback); wrapper.append(practice); target.append(wrapper);
  }
  document.addEventListener('DOMContentLoaded',()=>{
    document.addEventListener('click',event=>{ const button=event.target.closest('[data-view]'); if(!button) return; const view=button.dataset.view; if(document.getElementById('view-'+view)){event.preventDefault();selectView(view);} });
    const subjectSwitch=document.getElementById('discipline-switch');
    if(subjectSwitch) subjectSwitch.addEventListener('change',()=>syncSubject(subjectSwitch.value));
    document.addEventListener('lecture-library:ready',()=>syncSubject(activeSubject, false));
    const form=document.getElementById('spelling-form'), input=document.getElementById('spelling-input');
    if(form && input){form.addEventListener('submit',event=>{event.preventDefault();renderSpelling(input.value);}); if(!input.value)input.value='Ophthalmology'; renderSpelling(input.value);}
    syncSubject('oph', false);
    selectView('dashboard');
  });
  window.ClinicalStudio={selectView,speak,setSubject:syncSubject,get activeView(){return activeView;},get activeSubject(){return activeSubject;}};
})();
