# Ophthalmology & ENT Study Studio

A tablet-first study library for Ophthalmology and ENT, with a separate Morning Review experience for Ophthalmology.

## What is included

- **Ophthalmology library:** 18 archive entries across 349 pages, with large page viewing, progress tracking, and the archive exports kept separate from independently supplied lecture PDFs.
- **Morning Review (Ophthalmology only):** 297 review points, 172 locally stored source-page images, and 90 local audio files across 32 packs. Source matching is marked honestly: 268 points have a full page match, 24 have a partial match, and 5 have no exact source page. No page is invented for those five points.
- **Separate study tools:** MCQ/OSPE practice, supplemental previous-cohort notes, explanations, and English word-chunk practice are kept distinct from the lecture PDFs.
- **ENT library:** 17 archive entries across 968 pages; 43 source-PDF records representing 39 unique PDFs; and 104 distinct questions (98 past and 6 additional). Some syllabus topics are partial or unavailable. This archive does not contain a separate ENT OSCE station/checklist bank or a previous-cohort notes set.

## Source and privacy notes

ENT source PDFs are reconstructed in the browser from local publication chunks and checked against their recorded byte sizes and SHA-256 hashes. Two L01 PDFs are published only as privacy-redacted study copies; the corresponding original source chunks remain local and are excluded by `.gitignore`. ENT L07 archive page 17 is also published as a redacted study copy with contact details removed; its original slide pack remains local and is excluded by `.gitignore`. One source set containing personal records was not included in the public archive. OCR working data and temporary source-corpus files are not part of this repository.

All Morning Review audio and source-page links point to local site assets; there are no temporary signed audio links or external audio CDNs.

## Use the site

Open `index.html` in the published site. On a tablet, use landscape orientation for the roomy PDF viewer. On a phone, the layout adapts to a single-column view. Lecture progress and Morning Review card position are stored locally in the browser on that device.

## Development and publishing

This is a static HTML/CSS/JavaScript site with no build step. GitHub Pages publishes the root of the `main` branch. For local preview, run a static server from this directory, for example:

```bash
python3 -m http.server 8787
```

Then open `http://localhost:8787/`.

## العربية

موقع دراسة تفاعلي لمادتي **Ophthalmology** و**ENT**، مع تجربة **Morning Review** مستقلة لـOphthalmology فقط. ملفات المحاضرات الأصلية منفصلة عن صفحات الأرشيف، وأسئلة MCQ/OSPE، وملاحظات الدفعة السابقة. صفحة ENT L07 رقم 17 منشورة كنسخة منقحة أزيلت منها بيانات التواصل، وبقيت الحزمة الأصلية محلية ومستثناة من Git.

تحتوي مراجعة الصباح على 297 نقطة: 268 لها مطابقة كاملة لصفحة مصدر، و24 مطابقة جزئية، و5 بلا صفحة دقيقة. أصول الصوت وصفحات المصادر محلية. بعض موضوعات ENT تغطيتها جزئية أو غير متاحة، ولا يوجد بنك مستقل لمحطات ENT OSCE/checklist أو مجموعة ملاحظات دفعة سابقة. لا تُعرض هذه المواد على أنها مكتملة.
