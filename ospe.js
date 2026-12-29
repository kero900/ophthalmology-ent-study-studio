/* Standalone original OSPE practice component. Mounts only inside #original-ospe-bank. */
(() => {
  "use strict";

  const namespace = (window.MinorClinicalOSPE = window.MinorClinicalOSPE || {});
  if (namespace.initialized) return;
  namespace.initialized = true;

  const DATA_KEY = "MinorClinicalOSPEData";
  const HOST_ID = "original-ospe-bank";
  const statusNames = {
    "source-marked": "Source-marked key",
    verified: "Verified key",
    unresolved: "Unresolved source key",
  };

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function mount(host) {
    if (!host || host.dataset.ospeMounted === "true") return;
    const data = window[DATA_KEY];
    if (!data || !Array.isArray(data.questions)) return;

    host.dataset.ospeMounted = "true";
    host.replaceChildren();
    const shell = make("section", "ospe-shell");
    shell.setAttribute("aria-label", "Original OSPE practice bank");
    host.appendChild(shell);

    const stateById = new Map();
    let currentIndex = 0;
    const subjectKey = () => window.ClinicalStudioSubject === "ent" ? "ent" : "oph";
    const subjectLabel = () => subjectKey() === "ent" ? "ENT" : "Ophthalmology";
    const getQuestions = () => {
      const regular = Array.isArray(data.questions) ? data.questions : [];
      const ent = Array.isArray(window.ENTOSPEQuestions) ? window.ENTOSPEQuestions : [];
      return (subjectKey() === "ent" ? ent : regular).filter((question) => question.subject === subjectKey());
    };

    function stateFor(question) {
      if (!stateById.has(question.id)) {
        stateById.set(question.id, { selected: "", revealed: true, checked: false, notice: "" });
      }
      return stateById.get(question.id);
    }

    function showKey(question, state, checked) {
      if (!question.correct) {
        state.revealed = true;
        state.checked = false;
        state.notice = "No answer key is saved for this question. No option is marked correct.";
        render();
        return;
      }
      state.revealed = true;
      state.checked = Boolean(checked);
      state.notice = "";
      render();
    }

    function render() {
      const visibleQuestions = getQuestions();
      if (currentIndex >= visibleQuestions.length) currentIndex = 0;
      shell.replaceChildren();
      shell.classList.toggle("ospe-shell--empty", visibleQuestions.length === 0);

      const header = make("header", "ospe-header");
      const headingBlock = make("div", "ospe-heading-block");
      headingBlock.appendChild(make("p", "ospe-eyebrow", "CLINICAL STUDY STUDIO  /  PRACTICE"));
      headingBlock.appendChild(make("h2", "ospe-title", `Original ${subjectLabel()} MCQ / OSPE bank`));
      headingBlock.appendChild(make("p", "ospe-intro", subjectKey() === "ent"
        ? `Practice from ${visibleQuestions.length} ENT past/additional question records. Some stems repeat. Key status is preserved; this is not an OSCE station/checklist bank.`
        : `Practice from the preserved Ophthalmology OSPE set (${visibleQuestions.length} questions). Answer keys and source evidence are retained from the original bank.`));
      header.appendChild(headingBlock);
      shell.appendChild(header);

      const toolbar = make("div", "ospe-toolbar");
      const position = visibleQuestions.length ? currentIndex + 1 : 0;
      const counter = make("div", "ospe-counter");
      counter.appendChild(make("span", "ospe-counter-current", String(position).padStart(2, "0")));
      counter.appendChild(make("span", "ospe-counter-divider", "/"));
      counter.appendChild(make("span", "ospe-counter-total", String(visibleQuestions.length).padStart(2, "0")));
      counter.appendChild(make("span", "ospe-counter-label", "question"));
      const nav = make("div", "ospe-nav");
      const previous = make("button", "ospe-nav-button", "Previous");
      previous.type = "button";
      previous.disabled = currentIndex <= 0 || visibleQuestions.length <= 1;
      previous.setAttribute("aria-label", "Previous question");
      previous.addEventListener("click", () => {
        if (currentIndex > 0) { currentIndex -= 1; render(); }
      });
      const next = make("button", "ospe-nav-button ospe-nav-button--next", "Next");
      next.type = "button";
      next.disabled = currentIndex >= visibleQuestions.length - 1 || visibleQuestions.length <= 1;
      next.setAttribute("aria-label", "Next question");
      next.addEventListener("click", () => {
        if (currentIndex < visibleQuestions.length - 1) { currentIndex += 1; render(); }
      });
      nav.append(previous, next);
      toolbar.append(counter, nav);
      shell.appendChild(toolbar);

      if (!visibleQuestions.length) {
        const empty = make("div", "ospe-empty", `No ${subjectLabel()} MCQ/OSPE questions are available.`);
        shell.appendChild(empty);
        return;
      }

      const question = visibleQuestions[currentIndex];
      const state = stateFor(question);
      const article = make("article", "ospe-card");
      article.setAttribute("aria-labelledby", "ospe-question-title");

      const metadata = make("div", "ospe-question-meta");
      const subjectTag = make("span", "ospe-tag ospe-tag--subject", subjectLabel());
      const kindTag = make("span", "ospe-tag", question.kind === "extra" ? "Additional" : "Past question");
      metadata.append(subjectTag, kindTag);
      if (question.topic) metadata.appendChild(make("span", "ospe-topic", question.topic));
      article.appendChild(metadata);

      const promptLayout = make("div", "ospe-prompt-layout");
      const prompt = make("div", "ospe-prompt-block");
      prompt.appendChild(make("h3", "ospe-question-title", question.stem || "Question prompt not available."));
      prompt.querySelector("h3").id = "ospe-question-title";
      if (question.image) {
        const figure = make("figure", "ospe-figure");
        const image = make("img", "ospe-image");
        image.src = question.image;
        image.alt = question.imageAlt || question.topic || "Clinical image for this OSPE question";
        image.loading = "lazy";
        image.decoding = "async";
        image.addEventListener("error", () => {
          figure.classList.add("ospe-figure--error");
          image.alt = "Question image could not be loaded from the local asset folder.";
        }, { once: true });
        figure.appendChild(image);
        promptLayout.append(prompt, figure);
      } else {
        promptLayout.appendChild(prompt);
      }
      article.appendChild(promptLayout);

      const options = make("fieldset", "ospe-options");
      options.appendChild(make("legend", "ospe-options-legend", "Choose one answer"));
      question.options.forEach((option) => {
        const label = make("label", "ospe-option");
        if (state.selected === option.letter) label.classList.add("ospe-option--selected");
        if (state.revealed && question.correct === option.letter) label.classList.add("ospe-option--key");
        const radio = make("input", "ospe-option-radio");
        radio.type = "radio";
        radio.name = `ospe-choice-${question.id}`;
        radio.value = option.letter;
        radio.checked = state.selected === option.letter;
        radio.addEventListener("change", () => {
          state.selected = option.letter;
          state.checked = false;
          state.notice = "";
          render();
        });
        const letter = make("span", "ospe-option-letter", option.letter);
        const text = make("span", "ospe-option-text", option.text);
        label.append(radio, letter, text);
        options.appendChild(label);
      });
      article.appendChild(options);

      const actions = make("div", "ospe-answer-actions");
      const check = make("button", "ospe-action-button ospe-action-button--primary", "Check my answer");
      check.type = "button";
      check.addEventListener("click", () => {
        if (!state.selected) {
          state.notice = "Choose an option first; the saved answer is shown below when available.";
          render();
          return;
        }
        showKey(question, state, true);
      });
      const listen = make("button", "ospe-action-button ospe-action-button--secondary", "Listen to question");
      listen.type = "button";
      listen.addEventListener("click", () => {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        if (window.ClinicalStudio) window.ClinicalStudio.speak(question.stem || "", "en-US");
      });
      actions.append(check, listen);
      article.appendChild(actions);

      if (state.notice || state.revealed) {
        const feedback = make("section", `ospe-feedback${state.checked && question.correct ? (state.selected === question.correct ? " ospe-feedback--correct" : " ospe-feedback--incorrect") : " ospe-feedback--neutral"}`);
        feedback.setAttribute("aria-live", "polite");
        feedback.setAttribute("aria-label", "Answer feedback");
        if (state.notice) {
          feedback.appendChild(make("p", "ospe-feedback-title", state.notice));
        }
        if (question.correct) {
          const correctOption = question.options.find((option) => option.letter === question.correct);
          const resultTitle = state.checked
            ? (state.selected === question.correct ? "Correct" : "Not quite")
            : "Saved answer key";
          feedback.appendChild(make("p", "ospe-feedback-title", resultTitle));
          feedback.appendChild(make("p", "ospe-key-line", `Correct answer: ${question.correct}${correctOption ? ` — ${correctOption.text}` : ""}`));
          if (question.keyStatus && statusNames[question.keyStatus]) {
            feedback.appendChild(make("p", "ospe-key-status", statusNames[question.keyStatus]));
          }
          if (question.explanationAr) {
            const explanation = make("p", "ospe-explanation", question.explanationAr);
            explanation.setAttribute("dir", "auto");
            feedback.appendChild(explanation);
          }
          if (question.answerEvidence) {
            const evidence = make("p", "ospe-evidence", question.answerEvidence);
            evidence.setAttribute("dir", "auto");
            feedback.appendChild(evidence);
          }
        } else {
          feedback.appendChild(make("p", "ospe-feedback-title", "No answer key is saved for this question. No option is marked correct."));
          if (question.answerEvidence) {
            const evidence = make("p", "ospe-evidence", question.answerEvidence);
            evidence.setAttribute("dir", "auto");
            feedback.appendChild(evidence);
          }
        }
        article.appendChild(feedback);
      }

      const sourceFields = [];
      if (question.source) sourceFields.push(["Source", question.source]);
      if (question.sourcePage) sourceFields.push(["Page", question.sourcePage]);
      if (question.lectureReference) sourceFields.push(["Lecture reference", question.lectureReference]);
      if (sourceFields.length || question.sourcePdfUrl) {
        const source = make("footer", "ospe-source");
        source.appendChild(make("h4", "ospe-source-heading", "Question source"));
        const sourceList = make("dl", "ospe-source-list");
        sourceFields.forEach(([term, value]) => {
          sourceList.appendChild(make("dt", "ospe-source-term", term));
          sourceList.appendChild(make("dd", "ospe-source-value", value));
        });
        source.appendChild(sourceList);
        if (question.sourcePdfUrl) {
          const link = make("a", "ospe-source-link", "Open original source PDF");
          link.href = question.sourcePdfUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.setAttribute("aria-label", `Open original source PDF${question.sourcePage ? `, page ${question.sourcePage}` : ""} in a new tab`);
          source.appendChild(link);
        }
        article.appendChild(source);
      }

      shell.appendChild(article);
      const footnote = make("p", "ospe-footnote", "Keys and explanations are shown only as preserved in the source bank; blank keys are intentionally left ungraded.");
      shell.appendChild(footnote);
    }

    document.addEventListener("studio:subject-change", () => { currentIndex = 0; render(); });
    render();
  }

  function boot() {
    const host = document.getElementById(HOST_ID);
    if (host && window[DATA_KEY]) {
      mount(host);
      if (host.dataset.ospeMounted === "true" && observer) observer.disconnect();
    }
  }

  let observer = null;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  observer = new MutationObserver(boot);
  if (!document.getElementById(HOST_ID) || !window[DATA_KEY]) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
