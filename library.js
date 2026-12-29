/* Independent lecture-library UI. Load lecture-data.js before this file. */
(function () {
  "use strict";

  var NS = "LectureLibrary";
  var OPH_DATA = Array.isArray(window.LectureLibraryData) ? window.LectureLibraryData : [];
  var ENT_DATA = Array.isArray(window.ENTLectureData) ? window.ENTLectureData : [];
  var DATA = OPH_DATA.concat(ENT_DATA);
  var SOURCE_PDFS = Object.assign({}, window.SourceLectureData || {}, window.ENTSourceLectureData || {});
  var ARCHIVE_NOTES = window.CohortArchiveNotes || {};
  var ENT_COVERAGE = Array.isArray(window.ENT_COVERAGE) ? window.ENT_COVERAGE : [];
  var SUBJECTS = { oph: "Ophthalmology", ent: "ENT" };
  var STATUS = { new: "Not started", studying: "In progress", complete: "Complete" };
  var STORAGE_KEY = "minor-clinical-studio.lecture-library.v1";
  var state = { lectureId: null, page: 1, query: "", subject: window.ClinicalStudioSubject === "ent" ? "ent" : "oph", progressFilter: "all", view: "dashboard" };
  var root = document;
  var slidePackCache = new Map();
  var slideCacheClock = 0;
  var activeSlideURL = null;
  var slideRequestId = 0;
  var MAX_SLIDE_PACK_BYTES = 4 * 1024 * 1024;
  var MAX_CACHED_SLIDE_PACKS = 3;
  // Archive and review materials use different lecture numbering: match topics explicitly.
  var NOTES_UNIT_BY_ARCHIVE_ID = {
    "oph-l01": "L01", "oph-l02": "L03", "oph-l03": "L04",
    "oph-l04": "L02", "oph-l05": "L05", "oph-l06": "L06",
    "oph-l07": "L07", "oph-l08": "L08", "oph-l09": "L09",
    "oph-l10": "L13", "oph-l11": "L11", "oph-l12": "L10",
    "oph-l13": "L12"
  };

  function el(selector) { return root.querySelector(selector); }
  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function safeRead() {
    try { return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}"); }
    catch (_) { return {}; }
  }
  function safeWrite(value) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch (_) { /* storage may be disabled */ }
  }
  function getStore() {
    var store = safeRead();
    if (!store || typeof store !== "object" || Array.isArray(store)) store = {};
    if (!store.status || typeof store.status !== "object") store.status = {};
    if (!store.recent || typeof store.recent !== "object") store.recent = {};
    return store;
  }
  function getStatus(id) {
    var value = getStore().status[id];
    return Object.prototype.hasOwnProperty.call(STATUS, value) ? value : "new";
  }
  function setStatus(id, value) {
    if (!DATA.some(function (lecture) { return lecture.id === id; })) return;
    if (!Object.prototype.hasOwnProperty.call(STATUS, value)) return;
    var store = getStore();
    store.status[id] = value;
    safeWrite(store);
    renderGrid();
    renderDashboard();
    if (state.lectureId === id) renderViewer();
    document.dispatchEvent(new CustomEvent("lecture-library:status", { detail: { id: id, status: value } }));
  }
  function getLecture(id) { return DATA.find(function (lecture) { return lecture.id === id; }) || null; }
  function cleanupSlideImage() {
    slideRequestId++;
    if (activeSlideURL) {
      URL.revokeObjectURL(activeSlideURL);
      activeSlideURL = null;
    }
  }
  function trimSlidePackCache() {
    while (slidePackCache.size > MAX_CACHED_SLIDE_PACKS) {
      var oldestKey = null;
      var oldestTime = Infinity;
      slidePackCache.forEach(function (entry, key) {
        if (entry.touched < oldestTime) { oldestTime = entry.touched; oldestKey = key; }
      });
      if (oldestKey === null) break;
      slidePackCache.delete(oldestKey);
    }
  }
  function getSlidePack(url) {
    var cached = slidePackCache.get(url);
    if (cached) {
      cached.touched = ++slideCacheClock;
      return cached.promise;
    }
    var entry = { touched: ++slideCacheClock, promise: null };
    entry.promise = window.fetch(url, { credentials: "same-origin" }).then(function (response) {
      if (!response.ok) throw new Error("Could not download slide pack (HTTP " + response.status + ").");
      return response.arrayBuffer();
    }).then(function (buffer) {
      if (!buffer.byteLength || buffer.byteLength > MAX_SLIDE_PACK_BYTES) {
        throw new Error("Slide pack size is invalid or exceeds 4 MiB.");
      }
      return buffer;
    }).catch(function (error) {
      if (slidePackCache.get(url) === entry) slidePackCache.delete(url);
      throw error;
    });
    slidePackCache.set(url, entry);
    trimSlidePackCache();
    return entry.promise;
  }
  async function requestSlideImage(lecture, page, requestId) {
    var frame = el("#lecture-viewer");
    var image = frame && frame.querySelector("[data-ll-slide-image]");
    var status = frame && frame.querySelector("[data-ll-slide-status]");
    var pageEntry = lecture.pageImages && lecture.pageImages[page - 1];
    if (!image || !status || !pageEntry) {
      if (status) { status.dataset.state = "error"; status.textContent = "Page image is not listed in the lecture manifest."; }
      return;
    }
    status.dataset.state = "loading";
    status.textContent = "Loading page " + page + "…";
    try {
      var packURL = new URL(pageEntry.pack, document.baseURI);
      if (packURL.origin !== window.location.origin) throw new Error("Slide pack points outside this website; loading was stopped.");
      var buffer = await getSlidePack(packURL.href);
      if (requestId !== slideRequestId || !image.isConnected) return;
      var offset = Number(pageEntry.offset);
      var length = Number(pageEntry.length);
      if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 1 || offset + length > buffer.byteLength) {
        throw new Error("The page byte range is invalid for its slide pack.");
      }
      var blob = new Blob([buffer.slice(offset, offset + length)], { type: "image/webp" });
      var objectURL = URL.createObjectURL(blob);
      activeSlideURL = objectURL;
      image.onload = function () {
        if (requestId !== slideRequestId || !image.isConnected) return;
        if (!image.naturalWidth) {
          image.hidden = true;
          status.dataset.state = "error";
          status.textContent = "Page image data could not be decoded.";
          if (activeSlideURL === objectURL) { URL.revokeObjectURL(objectURL); activeSlideURL = null; }
          return;
        }
        image.hidden = false;
        status.dataset.state = "ready";
        status.textContent = "";
      };
      image.onerror = function () {
        if (requestId !== slideRequestId || !image.isConnected) return;
        image.hidden = true;
        status.dataset.state = "error";
        status.textContent = "Page image could not be decoded. Please try this page again.";
        if (activeSlideURL === objectURL) { URL.revokeObjectURL(objectURL); activeSlideURL = null; }
      };
      image.src = objectURL;
    } catch (error) {
      if (requestId !== slideRequestId || !image.isConnected) return;
      image.hidden = true;
      status.dataset.state = "error";
      status.textContent = "Page image could not be loaded: " + (error && error.message ? error.message : "unknown error");
    }
  }
  function formatSize(bytes) { return (bytes / (1024 * 1024)).toFixed(1) + " MB"; }
  function pdfLinkMarkup(pdf, lectureId, index, page) {
    var key = lectureId + ":" + index + (page ? "@" + page : "");
    var label = (page ? 'Source page ' + escapeHTML(page) + ' · ' : '') + escapeHTML(pdf.label) + ' <span>(' + formatSize(pdf.bytes) + ')</span>';
    var actionText = pdf.redacted ? "Open privacy-redacted study copy" : "Open original PDF";
    var ariaText = pdf.redacted ? "Open or download privacy-redacted study copy" : "Open or download reconstructed original PDF";
    var action = Array.isArray(pdf.parts)
      ? '<button type="button" class="ll-pdf-link ll-pdf-rebuild" data-pdf-open="' + escapeHTML(key) + '" aria-label="' + ariaText + ': ' + escapeHTML(pdf.label) + '">' + actionText + ' ' + label + '</button>'
      : '<a class="ll-pdf-link" href="' + escapeHTML(pdf.url) + (page ? '#page=' + encodeURIComponent(page) : '') + '" target="_blank" rel="noopener">' + actionText + ' ' + label + '</a>';
    return '<div class="ll-pdf-item">' + action + '<div class="ll-pdf-status" data-pdf-status="' + escapeHTML(key) + '" role="status" aria-live="polite"></div></div>';
  }
  function setPdfStatus(status, message) {
    if (status) status.textContent = message;
  }
  async function rebuildPdf(pdf, status, popup, button, downloadName, page) {
    var buffers = [];
    var received = 0;
    var total = Number(pdf.bytes) || 0;
    var documentLabel = pdf.redacted ? "privacy-redacted study copy" : "original PDF";
    try {
      if (!Array.isArray(pdf.parts) || !pdf.parts.length) throw new Error("No PDF chunks are listed for this export.");
      for (var i = 0; i < pdf.parts.length; i++) {
        var part = pdf.parts[i];
        var partUrl = new URL(part.url, document.baseURI);
        if (partUrl.origin !== window.location.origin) throw new Error("A PDF chunk points outside this website; reconstruction was stopped.");
        setPdfStatus(status, "Downloading " + documentLabel + " · part " + (i + 1) + " of " + pdf.parts.length + " (" + Math.floor(received * 100 / total) + "%). Keep this page open.");
        var response = await fetch(partUrl.href, { credentials: "same-origin" });
        if (!response.ok) throw new Error("Could not download part " + (i + 1) + " (HTTP " + response.status + "). Check your connection and try again.");
        var buffer = await response.arrayBuffer();
        if (Number(part.bytes) !== buffer.byteLength) throw new Error("Part " + (i + 1) + " is incomplete or changed; no PDF was opened.");
        received += buffer.byteLength;
        buffers.push(buffer);
        setPdfStatus(status, "Downloaded part " + (i + 1) + " of " + pdf.parts.length + " · " + Math.min(100, Math.floor(received * 100 / total)) + "%");
      }
      if (received !== total) throw new Error("Reconstructed PDF size does not match the archive metadata; no PDF was opened.");
      var blob = new Blob(buffers, { type: "application/pdf" });
      var checksumNote = "Size verified";
      if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
        var joined = await blob.arrayBuffer();
        var hash = await window.crypto.subtle.digest("SHA-256", joined);
        var actualHash = Array.from(new Uint8Array(hash)).map(function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
        if (actualHash.toLowerCase() !== String(pdf.sha256 || "").toLowerCase()) throw new Error("SHA-256 verification failed; no PDF was opened. Please retry or report this archive error.");
        checksumNote = "Size and SHA-256 verified";
      }
      var objectUrl = URL.createObjectURL(blob);
      if (popup && !popup.closed) {
        try { popup.location.replace(objectUrl + (page ? '#page=' + encodeURIComponent(page) : '')); }
        catch (_) { try { popup.close(); } catch (ignore) { /* ignored */ } popup = null; }
      } else popup = null;
      setPdfStatus(status, documentLabel + " · " + checksumNote + (popup ? " · opened in a new tab. If it did not open, use the download link: " : " · ready. Tap the download link: "));
      if (status) {
        var link = document.createElement("a");
        link.className = "ll-pdf-download";
        link.href = objectUrl;
        link.download = downloadName;
        link.textContent = pdf.redacted ? "Download privacy-redacted study copy" : "Download reconstructed original PDF";
        status.appendChild(link);
      }
      // Keep the Blob URL alive long enough for Chrome's built-in PDF viewer to load it.
      window.setTimeout(function () { URL.revokeObjectURL(objectUrl); }, 15 * 60 * 1000);
    } catch (error) {
      if (popup && !popup.closed) { try { popup.close(); } catch (_) { /* ignored */ } }
      setPdfStatus(status, "PDF could not be prepared: " + (error && error.message ? error.message : "unknown error") + " No file was opened or downloaded.");
    } finally {
      if (button) button.disabled = false;
    }
  }
  function openReconstructedPdf(key, button) {
    var splitAt = String(key).lastIndexOf(":");
    var keyId = String(key).slice(0, splitAt);
    var isSource = keyId.indexOf("source~") === 0;
    var lecture = getLecture(isSource ? keyId.slice(7) : keyId);
    var indexAndPage = String(key).slice(splitAt + 1).split("@");
    var index = Number(indexAndPage[0]);
    var page = Number(indexAndPage[1]) || 0;
    var collection = lecture && (isSource ? (SOURCE_PDFS[lecture.id] || []) : lecture.pdfs);
    var pdf = collection && collection[index];
    var item = button.closest(".ll-pdf-item");
    var status = item && item.querySelector("[data-pdf-status]");
    if (!pdf || !Array.isArray(pdf.parts) || !status || button.disabled) return;
    var popup = null;
    try { popup = window.open("about:blank", "_blank"); } catch (_) { popup = null; }
    if (popup) {
      try { popup.document.title = pdf.redacted ? "Preparing privacy-redacted study copy" : "Preparing original PDF"; popup.document.body.textContent = "Preparing the PDF. Keep this tab open."; }
      catch (_) { /* PDF reconstruction continues; the page shows progress either way. */ }
    }
    status.textContent = pdf.redacted ? "Starting verified reconstruction of the privacy-redacted study copy…" : "Starting verified reconstruction of the original PDF…";
    button.disabled = true;
    rebuildPdf(pdf, status, popup, button, lecture.id + "-" + (pdf.version || "archive") + (pdf.redacted ? "-redacted-copy.pdf" : "-original.pdf"), page);
  }
  function currentLectures() { return DATA.filter(function (lecture) { return lecture.subject === state.subject; }); }
  function pagesTotal() { return currentLectures().reduce(function (sum, lecture) { return sum + lecture.pages; }, 0); }
  function matches(lecture) {
    if (lecture.subject !== state.subject) return false;
    if (state.progressFilter !== "all" && getStatus(lecture.id) !== state.progressFilter) return false;
    if (!state.query) return true;
    var q = state.query.toLowerCase();
    return [lecture.title, lecture.id, lecture.number, SUBJECTS[lecture.subject], lecture.sourceFilename]
      .join(" ").toLowerCase().indexOf(q) !== -1;
  }
  function renderEntCoverage() {
    var panel = el("#ent-coverage-note");
    if (!panel) return;
    panel.hidden = state.subject !== "ent";
    if (state.subject !== "ent") return;
    var list = el("#ent-coverage-list");
    if (list) list.innerHTML = ENT_COVERAGE.map(function (item) {
      var status = item.status === "matched" ? "Matched title/topic" : item.status === "partial" ? "Partial coverage" : "No standalone file";
      return '<li><strong>' + escapeHTML(item.unit + " · " + item.syllabusTitle) + '</strong><span>' + escapeHTML(status) + '</span><p>' + escapeHTML(item.note) + '</p></li>';
    }).join("");
    var sourceCount = ENT_DATA.reduce(function (sum, lecture) { return sum + ((SOURCE_PDFS[lecture.id] || []).length); }, 0);
    var summary = el("#ent-coverage-summary");
    if (summary) summary.textContent = ENT_DATA.length + " lecture entries · " + pagesTotal().toLocaleString() + " slide pages · " + sourceCount + " source PDF records";
    var questions = Array.isArray(window.ENTOSPEQuestions) ? window.ENTOSPEQuestions : [];
    var pastCount = questions.filter(function (question) { return question.kind === "past"; }).length;
    var extraCount = questions.filter(function (question) { return question.kind === "extra"; }).length;
    var availability = el("#ent-coverage-availability");
    if (availability) availability.textContent = "The separate ENT bank contains " + questions.length + " MCQ/OSPE questions (" + pastCount + " past, " + extraCount + " additional); some stems repeat. This archive has no separate ENT OSCE station/checklist bank or previous-cohort notes set.";
  }
  function cardMarkup(lecture) {
    var status = getStatus(lecture.id);
    var subject = SUBJECTS[lecture.subject] || lecture.subject;
    return '<article class="ll-card">' +
      '<div class="ll-card-top"><span class="ll-subject-tag">' + escapeHTML(subject) + '</span>' +
      '<span class="ll-status ll-status-' + status + '">' + escapeHTML(STATUS[status]) + '</span></div>' +
      '<div class="ll-card-code">Archive · ' + escapeHTML(lecture.number || lecture.id.toUpperCase()) + '</div>' +
      '<h3 class="ll-card-title">' + escapeHTML(lecture.title) + '</h3>' +
      '<p class="ll-card-meta">' + lecture.pages + ' pages <span aria-hidden="true">·</span> Archived material</p>' +
      '<div class="ll-card-actions"><button type="button" class="ll-primary" data-lecture-open="' + escapeHTML(lecture.id) + '">Open lecture</button>' +
      '<label class="ll-status-label">Progress <select data-lecture-status="' + escapeHTML(lecture.id) + '" aria-label="Progress for ' + escapeHTML(lecture.title) + '">' +
      Object.keys(STATUS).map(function (key) { return '<option value="' + key + '"' + (status === key ? ' selected' : '') + '>' + escapeHTML(STATUS[key]) + '</option>'; }).join("") +
      '</select></label></div></article>';
  }
  function renderGrid() {
    var grid = el("#lecture-grid");
    if (!grid) return;
    var filtered = DATA.filter(matches);
    grid.innerHTML = filtered.length ? filtered.map(cardMarkup).join("") :
      '<div class="ll-empty"><strong>No lectures match that search.</strong><span>Try a different lecture title or number.</span></div>';
    grid.setAttribute("aria-live", "polite");
  }
  function renderStats() {
    var target = el("#dashboard-stats");
    if (!target) return;
    var current = currentLectures();
    var done = current.filter(function (lecture) { return getStatus(lecture.id) === "complete"; }).length;
    var studying = current.filter(function (lecture) { return getStatus(lecture.id) === "studying"; }).length;
    target.innerHTML = '<div class="ll-stat"><span class="ll-stat-number">' + current.length + '</span><span>Archive entries</span></div>' +
      '<div class="ll-stat"><span class="ll-stat-number">' + pagesTotal().toLocaleString() + '</span><span>Pages in archive</span></div>' +
      '<div class="ll-stat"><span class="ll-stat-number">' + done + '</span><span>Completed</span></div>' +
      '<div class="ll-stat"><span class="ll-stat-number">' + studying + '</span><span>In progress</span></div>';
  }
  function renderRecent() {
    var target = el("#dashboard-recent");
    if (!target) return;
    var store = getStore();
    var rows = Object.keys(store.recent).map(function (id) { return { id: id, at: Number(store.recent[id]) || 0 }; })
      .filter(function (item) { var lecture = getLecture(item.id); return !!lecture && lecture.subject === state.subject; })
      .sort(function (a, b) { return b.at - a.at; }).slice(0, 5);
    target.innerHTML = rows.length ? '<div class="ll-recent-list">' + rows.map(function (item) {
      var lecture = getLecture(item.id);
      var when = item.at ? new Date(item.at).toLocaleDateString() : "Recently opened";
      return '<button type="button" class="ll-recent-item" data-lecture-open="' + escapeHTML(lecture.id) + '">' +
        '<span><strong>' + escapeHTML(lecture.title) + '</strong><small>' + escapeHTML(SUBJECTS[lecture.subject]) + ' · ' + escapeHTML(when) + '</small></span>' +
        '<span class="ll-recent-status">' + escapeHTML(STATUS[getStatus(lecture.id)]) + '</span></button>';
    }).join("") + '</div>' : '<p class="ll-muted">Your recently opened lectures will appear here on this device.</p>';
  }
  function renderDashboard() { renderStats(); renderRecent(); }

  function renderViewer() {
    cleanupSlideImage();
    var viewer = el("#lecture-viewer");
    if (!viewer) return;
    var lecture = getLecture(state.lectureId);
    if (!lecture) {
      viewer.hidden = true;
      viewer.classList.remove("ll-reader-open");
      viewer.innerHTML = "";
      return;
    }
    var page = Math.min(Math.max(1, state.page), lecture.pages);
    state.page = page;
    var pageEntry = lecture.pageImages && lecture.pageImages[page - 1];
    var privacyNotice = pageEntry && pageEntry.redacted
      ? '<p class="ll-redacted-notice" role="note"><strong>Privacy-redacted page:</strong> contact details removed from this public study copy.</p>'
      : '';
    var lower = Math.max(1, page - 2);
    var upper = Math.min(lecture.pages, page + 2);
    var pageButtons = [];
    for (var p = lower; p <= upper; p++) {
      pageButtons.push('<button type="button" class="ll-page-chip' + (p === page ? ' is-current' : '') + '" data-ll-action="page" data-page="' + p + '" aria-current="' + (p === page ? 'page' : 'false') + '">Page ' + p + '</button>');
    }
    var subjectLectures = currentLectures();
    var currentIndex = subjectLectures.findIndex(function (item) { return item.id === lecture.id; });
    var prevLecture = subjectLectures[currentIndex - 1];
    var nextLecture = subjectLectures[currentIndex + 1];
    viewer.hidden = false;
    viewer.classList.add("ll-reader-open");
    var archivePdfs = Array.isArray(lecture.pdfs) ? lecture.pdfs : [];
    var sourcePdfs = SOURCE_PDFS[lecture.id] || [];
    var archiveSection = archivePdfs.length
      ? '<section class="ll-pdf-panel"><h3>Previous-cohort archive PDF exports</h3><p>Archive exports are separate from the original lecture files. The page image above is the archive-rendered version.</p><div class="ll-pdf-links">' + archivePdfs.map(function (pdf, index) { return pdfLinkMarkup(pdf, lecture.id, index); }).join("") + '</div></section>'
      : '<section class="ll-pdf-panel"><h3>Archive slide pages</h3><p>The archive slide pages are available above; no separate downloadable archive PDF export is indexed for this entry.</p></section>';
    var sourceSection = '<section class="ll-pdf-panel"><h3>Separate original lecture source files</h3><p>These independently supplied PDFs and versions are kept separate from the archive-rendered slide pages.</p><div class="ll-pdf-links">' +
      (sourcePdfs.length ? sourcePdfs.map(function (pdf, index) { return pdfLinkMarkup(pdf, 'source~' + lecture.id, index); }).join("") : '<p>No separate original lecture source file is indexed for this topic.</p>') + '</div></section>';
    viewer.innerHTML = '<section class="ll-reader" aria-label="Lecture reader">' +
      '<header class="ll-reader-header"><div><button type="button" class="ll-back" data-ll-action="back">← Back to library</button>' +
      '<div class="ll-reader-kicker">' + escapeHTML(SUBJECTS[lecture.subject]) + ' · ' + escapeHTML(lecture.number || lecture.id.toUpperCase()) + '</div>' +
      '<h2>' + escapeHTML(lecture.title) + '</h2><p>' + lecture.pages + ' pages · Source archive page rendering</p></div>' +
      '<label class="ll-status-label">Progress <select data-lecture-status="' + escapeHTML(lecture.id) + '" aria-label="Progress for ' + escapeHTML(lecture.title) + '">' +
      Object.keys(STATUS).map(function (key) { return '<option value="' + key + '"' + (getStatus(lecture.id) === key ? ' selected' : '') + '>' + escapeHTML(STATUS[key]) + '</option>'; }).join("") +
      '</select></label></header>' +
      '<nav class="ll-lecture-nav" aria-label="Adjacent lectures">' +
      (prevLecture ? '<button type="button" data-ll-action="lecture" data-direction="previous">← ' + escapeHTML(prevLecture.title) + '</button>' : '<span></span>') +
      (nextLecture ? '<button type="button" data-ll-action="lecture" data-direction="next">' + escapeHTML(nextLecture.title) + ' →</button>' : '<span></span>') + '</nav>' +
      '<div class="ll-pagebar"><button type="button" class="ll-secondary" data-ll-action="prev-page"' + (page <= 1 ? ' disabled' : '') + '>Previous page</button>' +
      '<label>Page <input type="number" min="1" max="' + lecture.pages + '" value="' + page + '" data-ll-page-input aria-label="Go to page"> <span>of ' + lecture.pages + '</span></label>' +
      '<button type="button" class="ll-secondary" data-ll-action="next-page"' + (page >= lecture.pages ? ' disabled' : '') + '>Next page</button></div>' +
      privacyNotice +
      '<figure class="ll-page-frame"><div class="ll-slide-status" data-ll-slide-status data-state="loading" role="status" aria-live="polite">Loading page ' + page + '…</div><img data-ll-slide-image alt="' + escapeHTML(lecture.title) + ', page ' + page + ' of ' + lecture.pages + '" loading="eager" decoding="async" hidden><figcaption>Page ' + page + ' / ' + lecture.pages + '</figcaption></figure>' +
      '<nav class="ll-pagination" aria-label="Page selection">' +
      '<button type="button" class="ll-page-chip" data-ll-action="page" data-page="1">First</button>' + pageButtons.join("") +
      '<button type="button" class="ll-page-chip" data-ll-action="page" data-page="' + lecture.pages + '">Last</button></nav>' +
      archiveSection + sourceSection +
      '</section>';
    requestSlideImage(lecture, page, slideRequestId);
  }
  function renderSupplementalNotes(lecture) {
    var target = el("#supplemental-notes");
    if (!target) return;
    var heading = '<div class="supplemental-heading"><span class="supplemental-bullet"></span><span class="micro-label">SUPPLEMENTAL NOTES · SOURCES KEPT SEPARATE</span></div>';
    if (!lecture) {
      target.innerHTML = heading + '<p>Select a lecture to view previous-cohort archive notes and separately indexed review-source annotations.</p>';
      return;
    }
    if (lecture.subject === "ent") {
      target.innerHTML = heading + '<p>No separate previous-cohort notes or ENT review-source annotations are indexed in this archive. The original lecture PDFs remain available in the source panel above.</p>';
      return;
    }
    var archiveRecord = ARCHIVE_NOTES[lecture.id] || null;
    var archiveNotes = archiveRecord && Array.isArray(archiveRecord.notes) ? archiveRecord.notes : [];
    var archivePdfIndex = lecture.pdfs.findIndex(function (pdf) { return String(pdf.version || "").toLowerCase() === "v2"; });
    var archiveItems = archiveNotes.map(function (item) {
      var archiveLink = archivePdfIndex >= 0 && Number(item.page) <= lecture.pages
        ? pdfLinkMarkup(lecture.pdfs[archivePdfIndex], lecture.id, archivePdfIndex, item.page)
        : '<p>Matching archive v2 PDF page is not linked for this note.</p>';
      return '<li><p><strong>Page ' + escapeHTML(item.page) + ' · Previous-cohort archive v2</strong></p>' +
        '<p>' + escapeHTML(item.note) + '</p>' +
        (item.ar ? '<p lang="ar" dir="rtl">' + escapeHTML(item.ar) + '</p>' : '') + archiveLink + '</li>';
    }).join("");
    var archiveGroup = '<details class="note-source-group" data-note-source="archive"><summary><span>Previous-cohort archive notes</span><span class="note-source-count">Archive v2 · ' + archiveNotes.length + '</span></summary>' +
      '<div class="note-source-copy"><p>Readable handwritten additions transcribed from the supplied archive v2 pages. Unclear writing may be omitted or marked; each page link opens the matching archive PDF page.</p></div>' +
      (archiveItems ? '<ol class="supplemental-note-list">' + archiveItems + '</ol>' : '<p class="note-source-empty">No readable handwritten additions are indexed for this archive item.</p>') + '</details>';
    var unit = NOTES_UNIT_BY_ARCHIVE_ID[String(lecture.id || "")] || "";
    var studyData = window.MINOR_STUDY_DATA;
    var record = unit && studyData && Array.isArray(studyData.records)
      ? studyData.records.find(function (item) { return item.type === "lecture" && item.unit === unit; })
      : null;
    var notes = record && Array.isArray(record.extras) ? record.extras : [];
    var items = notes.map(function (item) {
      var sources = SOURCE_PDFS[lecture.id] || [];
      var sourceIndex = sources.findIndex(function (pdf) { return pdf.version.toLowerCase() === String(item.version || '').toLowerCase() && Number(item.page) <= pdf.pages; });
      var sourceLink = sourceIndex >= 0 ? pdfLinkMarkup(sources[sourceIndex], 'source~' + lecture.id, sourceIndex, item.page) : '<p>Source version not linked here.</p>';
      return '<li><p><strong>Page ' + escapeHTML(item.page) + ' · Source version: ' + escapeHTML(item.version) + '</strong></p>' +
        '<p>' + escapeHTML(item.note) + '</p>' +
        (item.ar ? '<p lang="ar" dir="rtl">' + escapeHTML(item.ar) + '</p>' : '') + sourceLink + '</li>';
    }).join("");
    var reviewGroup = '<details class="note-source-group" data-note-source="review"><summary><span>Separate review-source annotations</span><span class="note-source-count">' + notes.length + '</span></summary>' +
      '<div class="note-source-copy"><p>These annotations come from separately supplied review files, not the previous-cohort archive. Page numbers and version names refer only to that review source; source pages are linked when the exact version is available.</p></div>' +
      (items ? '<ol class="supplemental-note-list">' + items + '</ol>' : '<p class="note-source-empty">No review-source annotations are indexed for this lecture.</p>') + '</details>';
    target.innerHTML = heading + archiveGroup + reviewGroup;
  }
  function openLecture(id, page) {
    var lecture = getLecture(id);
    if (!lecture) return false;
    state.lectureId = lecture.id;
    state.page = Math.min(Math.max(Number(page) || 1, 1), lecture.pages);
    var store = getStore();
    store.recent[lecture.id] = Date.now();
    if (!store.status[lecture.id]) store.status[lecture.id] = "studying";
    safeWrite(store);
    var library = el("#view-library");
    if (library) library.classList.add("reading-mode");
    renderViewer();
    renderSupplementalNotes(lecture);
    renderDashboard();
    renderGrid();
    document.dispatchEvent(new CustomEvent("lecture-library:open", { detail: { id: lecture.id, page: state.page } }));
    var viewer = el("#lecture-viewer");
    if (viewer) viewer.scrollIntoView({ behavior: "smooth", block: "start" });
    return true;
  }
  function changePage(page) {
    var lecture = getLecture(state.lectureId);
    if (!lecture) return;
    var n = Number(page);
    if (!Number.isFinite(n)) return;
    state.page = Math.min(Math.max(Math.floor(n), 1), lecture.pages);
    renderViewer();
  }
  function init() {
    if (!DATA.length) {
      console.error("LectureLibrary: lecture-data.js is missing or empty.");
      return;
    }
    state.subject = window.ClinicalStudioSubject === "ent" ? "ent" : "oph";
    var search = el("#lecture-search");
    if (search) state.query = String(search.value || "").trim();
    var filter = el("#subject-filter");
    if (filter) state.progressFilter = String(filter.value || "all");
    document.addEventListener("studio:subject-change", function (event) {
      state.subject = event.detail && event.detail.subject === "ent" ? "ent" : "oph";
      state.lectureId = null;
      state.page = 1;
      cleanupSlideImage();
      var libraryView = el("#view-library");
      if (libraryView) libraryView.classList.remove("reading-mode");
      var viewer = el("#lecture-viewer");
      if (viewer) viewer.hidden = true;
      renderEntCoverage();
      renderGrid();
      renderDashboard();
      renderSupplementalNotes(null);
    });
    document.addEventListener("input", function (event) {
      if (event.target && event.target.id === "lecture-search") {
        state.query = String(event.target.value || "").trim();
        renderGrid();
      }
    });
    document.addEventListener("click", function (event) {
      var target = event.target && event.target.closest ? event.target.closest("[data-lecture-open], [data-ll-action], [data-view], [data-pdf-open]") : null;
      if (!target) return;
      if (target.hasAttribute("data-pdf-open")) {
        event.preventDefault();
        openReconstructedPdf(target.getAttribute("data-pdf-open"), target);
        return;
      }
      if (target.hasAttribute("data-lecture-open")) {
        event.preventDefault();
        if (!target.closest("#view-library")) {
          var libraryNav = document.querySelector('button[data-view="library"]');
          if (libraryNav) libraryNav.click();
        }
        openLecture(target.getAttribute("data-lecture-open"), 1);
        return;
      }
      if (target.hasAttribute("data-view")) {
        var view = target.getAttribute("data-view");
        if (["dashboard", "library", "study", "spelling"].indexOf(view) !== -1) {
          state.view = view;
          if (view !== "library") cleanupSlideImage();
          if (view === "library") {
            cleanupSlideImage();
            var libraryView = el("#view-library");
            if (libraryView) libraryView.classList.remove("reading-mode");
            var viewer = el("#lecture-viewer");
            if (viewer) viewer.hidden = true;
            renderGrid();
          }
          document.dispatchEvent(new CustomEvent("lecture-library:view", { detail: { view: view } }));
        }
        return;
      }
      var action = target.getAttribute("data-ll-action");
      if (action === "back") {
        cleanupSlideImage();
        var libraryBack = el("#view-library");
        if (libraryBack) libraryBack.classList.remove("reading-mode");
        var viewerBack = el("#lecture-viewer");
        if (viewerBack) viewerBack.hidden = true;
        state.view = "library";
        document.dispatchEvent(new CustomEvent("lecture-library:view", { detail: { view: "library" } }));
      } else if (action === "page") changePage(target.getAttribute("data-page"));
      else if (action === "prev-page") changePage(state.page - 1);
      else if (action === "next-page") changePage(state.page + 1);
      else if (action === "lecture") {
        var subjectLectures = currentLectures();
        var index = subjectLectures.findIndex(function (item) { return item.id === state.lectureId; });
        var delta = target.getAttribute("data-direction") === "previous" ? -1 : 1;
        var next = subjectLectures[index + delta];
        if (next) openLecture(next.id, 1);
      }
    });
    document.addEventListener("change", function (event) {
      var target = event.target;
      if (target && target.id === "subject-filter") {
        state.progressFilter = String(target.value || "all");
        renderGrid();
      }
      if (target && target.matches && target.matches("[data-lecture-status]")) setStatus(target.getAttribute("data-lecture-status"), target.value);
      if (target && target.matches && target.matches("[data-ll-page-input]")) changePage(target.value);
    });
    document.addEventListener("keydown", function (event) {
      if (event.target && /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
      if (!state.lectureId) return;
      if (event.key === "ArrowRight") changePage(state.page + 1);
      if (event.key === "ArrowLeft") changePage(state.page - 1);
    });
    renderGrid();
    renderDashboard();
    renderEntCoverage();
    renderSupplementalNotes(null);
    var ophPages = OPH_DATA.reduce(function (sum, lecture) { return sum + lecture.pages; }, 0);
    var entPages = ENT_DATA.reduce(function (sum, lecture) { return sum + lecture.pages; }, 0);
    if (OPH_DATA.length !== 18 || ophPages !== 349) console.warn("LectureLibrary: verify Ophthalmology archive totals", OPH_DATA.length, ophPages);
    if (ENT_DATA.length !== 17 || entPages !== 968) console.warn("LectureLibrary: verify ENT archive totals", ENT_DATA.length, entPages);
    window[NS] = Object.freeze({
      lectures: DATA,
      open: openLecture,
      setStatus: setStatus,
      getStatus: getStatus,
      getLecture: getLecture,
      getCurrent: function () { return { id: state.lectureId, page: state.page }; },
      setPage: changePage,
      refresh: function () { renderGrid(); renderDashboard(); renderViewer(); },
      counts: function (subject) {
        var key = subject === "ent" ? "ent" : subject === "oph" ? "oph" : state.subject;
        var records = DATA.filter(function (lecture) { return lecture.subject === key; });
        return { lectures: records.length, pages: records.reduce(function (sum, lecture) { return sum + lecture.pages; }, 0), sourcePdfs: records.reduce(function (sum, lecture) { return sum + ((SOURCE_PDFS[lecture.id] || []).length); }, 0) };
      }
    });
    document.dispatchEvent(new CustomEvent("lecture-library:ready", { detail: window[NS].counts(state.subject) }));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
