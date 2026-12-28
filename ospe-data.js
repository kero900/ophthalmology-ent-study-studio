/* Original Ophthalmology OSPE question data; image URLs map to local assets/ospe. */
window.MinorClinicalOSPEData = {
  "counts": {
    "total": 13,
    "ophthalmology": 13
  },
  "questions": [
    {
      "id": "past-oph-dendritic-ulcer",
      "subject": "oph",
      "kind": "past",
      "topic": "Cornea",
      "stem": "What is the most likely diagnosis shown in the image?",
      "options": [
        {
          "letter": "A",
          "text": "Adenoviral epithelial keratitis"
        },
        {
          "letter": "B",
          "text": "Herpes zoster pseudodendritic keratitis"
        },
        {
          "letter": "C",
          "text": "Acanthamoeba keratitis"
        },
        {
          "letter": "D",
          "text": "Herpes simplex epithelial keratitis"
        }
      ],
      "correct": "D",
      "explanationAr": "تُظهر الصورة قرحة قرنية متغصنة بصبغة الفلوريسئين، وهي نمط يتوافق مع التهاب القرنية الظهاري بفيروس الهربس البسيط.",
      "image": "assets/ospe/initial/previous-dendritic.png",
      "imageAlt": "Fluorescein-stained corneal lesion",
      "source": "Final OSPE Ophtha, second term #28",
      "sourcePage": "2",
      "lectureReference": "Cornea lecture, p. 12"
    },
    {
      "id": "past-oph-pdr",
      "subject": "oph",
      "kind": "past",
      "topic": "Retina",
      "stem": "What is the most likely diagnosis shown in this fundus photograph?",
      "options": [
        {
          "letter": "A",
          "text": "Severe nonproliferative diabetic retinopathy"
        },
        {
          "letter": "B",
          "text": "Proliferative diabetic retinopathy"
        },
        {
          "letter": "C",
          "text": "Central retinal vein occlusion"
        },
        {
          "letter": "D",
          "text": "Branch retinal vein occlusion"
        }
      ],
      "correct": "B",
      "explanationAr": "تُظهر صورة قاع العين اعتلالًا شبكيًا سكريًا تكاثريًا، كما ورد تشخيص الصورة في ورقة الاختبار السابقة.",
      "image": "assets/ospe/initial/previous-pdr.png",
      "imageAlt": "Fundus photograph showing retinal vascular abnormalities",
      "source": "Final OSPE Ophtha, second term #28",
      "sourcePage": "2",
      "lectureReference": "Retinal Disorders lecture"
    },
    {
      "id": "extra-oph-keratoconus",
      "subject": "oph",
      "kind": "extra",
      "priority": "week",
      "topic": "Cornea",
      "stem": "Which diagnosis best accounts for the corneal contour shown in the image?",
      "options": [
        {
          "letter": "A",
          "text": "Pellucid marginal degeneration"
        },
        {
          "letter": "B",
          "text": "Keratoconus"
        },
        {
          "letter": "C",
          "text": "Keratoglobus"
        },
        {
          "letter": "D",
          "text": "Terrien marginal degeneration"
        }
      ],
      "correct": "B",
      "explanationAr": "يظهر تحدّب موضّع مخروطي للقرنية، وهو ما يتوافق مع ترققها وبروزها المخروطي في القرنية المخروطية.",
      "image": "assets/ospe/initial/extra-keratoconus.png",
      "imageAlt": "Clinical corneal contour image",
      "source": "Cornea lecture",
      "sourcePage": "12",
      "lectureReference": "Cornea lecture, p. 12"
    },
    {
      "id": "extra-oph-crvo",
      "subject": "oph",
      "kind": "extra",
      "priority": "week",
      "topic": "Retina",
      "stem": "What is the most likely diagnosis shown in this fundus photograph?",
      "options": [
        {
          "letter": "A",
          "text": "Branch retinal vein occlusion (BRVO)"
        },
        {
          "letter": "B",
          "text": "Central retinal artery occlusion (CRAO)"
        },
        {
          "letter": "C",
          "text": "Central retinal vein occlusion (CRVO)"
        },
        {
          "letter": "D",
          "text": "Branch retinal artery occlusion (BRAO)"
        }
      ],
      "correct": "C",
      "explanationAr": "يظهر نزف منتشر في الشبكية مع أوردة شبكية متوسعة ومتعرجة، وهو النمط الموضح لانسداد الوريد الشبكي المركزي في المحاضرة.",
      "image": "assets/ospe/initial/extra-crvo.png",
      "imageAlt": "Fundus photograph showing widespread retinal changes",
      "source": "Retinal Disorders lecture",
      "sourcePage": "16",
      "lectureReference": "Retinal Disorders lecture, p. 16"
    },
    {
      "id": "past-oph-ring-abscess",
      "subject": "oph",
      "kind": "past",
      "topic": "Cornea — Acanthamoeba keratitis",
      "stem": "The image shows a corneal ring abscess. Which organism is the most likely cause?",
      "correct": "A",
      "explanationAr": "تُظهر الصورة ارتشاحًا حلقيًا في سدى القرنية. يرتبط هذا النمط بالتهاب القرنية بـAcanthamoeba، وهو ما يتوافق مع وصف محطة الاختبار السابقة وشرح المحاضرة.",
      "image": "assets/ospe/research/past_ring_abscess.png",
      "imageAlt": "صورة سريرية للقرنية تُظهر ارتشاحًا حلقيًا حول المركز.",
      "source": "OSPE ophthalmology Final 28# 1st term — previous exam",
      "sourcePage": "1",
      "lectureReference": "Notes, L7-cornea, p. 11 — Acanthamoeba keratitis / ring abscess",
      "options": [
        {
          "letter": "A",
          "text": "Acanthamoeba species"
        },
        {
          "letter": "B",
          "text": "Herpes simplex virus type 1"
        },
        {
          "letter": "C",
          "text": "Fusarium species"
        },
        {
          "letter": "D",
          "text": "Pseudomonas aeruginosa"
        }
      ]
    },
    {
      "id": "past-oph-scleromalacia",
      "subject": "oph",
      "kind": "past",
      "topic": "Sclera and scleritis",
      "stem": "What is the most likely diagnosis shown in the image?",
      "correct": "C",
      "explanationAr": "تُظهر الصورة ترقّقًا موضّعًا في الصلبة مع ظهور لون العنبية الداكن من خلالها، وهو مظهر scleromalacia perforans. ترتبط الحالة عادةً بالتهاب المفاصل الروماتويدي طويل الأمد مع هدوء العين.",
      "image": "assets/ospe/research/past_scleromalacia.png",
      "imageAlt": "صورة عين تُظهر ترققًا موضعيًا في الصلبة وظهور لون العنبية من خلالها.",
      "source": "OSPE ophthalmology Final 28# 1st term — previous exam",
      "sourcePage": "1",
      "lectureReference": "Notes, L7-cornea, p. 17",
      "options": [
        {
          "letter": "A",
          "text": "Necrotizing anterior scleritis with inflammation"
        },
        {
          "letter": "B",
          "text": "Nodular anterior scleritis"
        },
        {
          "letter": "C",
          "text": "Scleromalacia perforans"
        },
        {
          "letter": "D",
          "text": "Posterior scleritis"
        }
      ]
    },
    {
      "id": "past-oph-hypopyon-uveitis",
      "subject": "oph",
      "kind": "past",
      "topic": "Anterior uveitis / hypopyon",
      "stem": "The image shows hypopyon. Which diagnosis was paired with this sign in the past OSPE station?",
      "correct": "A",
      "explanationAr": "تُظهر الصورة طبقة بيضاء مترسبة في أسفل الحجرة الأمامية (hypopyon). اقترنت العلامة في محطة الاختبار بالتهاب العنبية الأمامي المرتبط بالتهاب الفقار المقسط، وهو من الارتباطات المعروفة لالتهاب العنبية الحاد المرتبط بـHLA‑B27.",
      "image": "assets/ospe/research/past_hypopyon.png",
      "imageAlt": "صورة عين تُظهر طبقة بيضاء مترسبة في أسفل الحجرة الأمامية (hypopyon).",
      "source": "OSPE ophthalmology Final 28# 1st term — previous exam",
      "sourcePage": "1",
      "lectureReference": "Notes, L8-uveitis, pp. 7, 10 — anterior uveitis / HLA-B27",
      "options": [
        {
          "letter": "A",
          "text": "Anterior uveitis secondary to ankylosing spondylitis"
        },
        {
          "letter": "B",
          "text": "Anterior uveitis associated with juvenile idiopathic arthritis"
        },
        {
          "letter": "C",
          "text": "Infective corneal ulcer with hypopyon"
        },
        {
          "letter": "D",
          "text": "Postoperative endophthalmitis with hypopyon"
        }
      ]
    },
    {
      "id": "past-oph-optic-neuritis-mri",
      "subject": "oph",
      "kind": "past",
      "topic": "Optic neuritis and MRI",
      "stem": "In this optic-neuritis station, what does the MRI finding shown most strongly indicate?",
      "correct": "B",
      "explanationAr": "تُظهر صورة الرنين آفات متعددة لإزالة الميالين؛ وفي سياق محطة التهاب العصب البصري يشير ذلك إلى إزالة الميالين المرتبطة بالتصلّب المتعدد، وهو سبب شائع لالتهاب العصب البصري.",
      "image": "assets/ospe/research/past_optic_neuritis.png",
      "imageAlt": "صورة MRI محورية للدماغ تُظهر آفات متعددة متوافقة مع إزالة الميالين.",
      "source": "Final OSPE OPhtha, second term #28 — previous exam",
      "sourcePage": "1",
      "lectureReference": "Notes, L9-neuro ophthalmology, p. 12 — optic neuritis / MRI for multiple sclerosis",
      "options": [
        {
          "letter": "A",
          "text": "Ischemic optic neuropathy"
        },
        {
          "letter": "B",
          "text": "Multiple sclerosis–associated demyelination"
        },
        {
          "letter": "C",
          "text": "Neuromyelitis optica spectrum disorder"
        },
        {
          "letter": "D",
          "text": "Compressive optic neuropathy"
        }
      ]
    },
    {
      "id": "past-oph-thyroid-eye-ct",
      "subject": "oph",
      "kind": "past",
      "topic": "Thyroid eye disease — CT",
      "stem": "Which CT finding is most consistent with this image?",
      "correct": "A",
      "explanationAr": "تُظهر الصورة جحوظًا ثنائيًا مع تضخم العضلات خارج المقلة، وهو نمط يتوافق مع مرض العين الدرقي. توسّع الوريد العيني العلوي أو الكتلة الحجاجية المحددة يوجّهان إلى احتمالات أخرى.",
      "image": "assets/ospe/research/past_thyroid_eye.png",
      "imageAlt": "صورة CT محورية للحجاج تُظهر جحوظًا وتضخم العضلات خارج المقلة.",
      "source": "Final OSPE OPhtha, second term #28 — previous exam",
      "sourcePage": "1",
      "lectureReference": "Notes, L11 — Diseases of the Orbit, pp. 6, 8",
      "options": [
        {
          "letter": "A",
          "text": "Bilateral proptosis with enlargement of the extraocular muscles"
        },
        {
          "letter": "B",
          "text": "Bilateral proptosis with enlarged superior ophthalmic veins"
        },
        {
          "letter": "C",
          "text": "A unilateral, well-circumscribed intraconal mass without muscle enlargement"
        },
        {
          "letter": "D",
          "text": "Orbital fat stranding associated with ethmoidal sinusitis"
        }
      ]
    },
    {
      "id": "past-oph-rubeosis-iridis",
      "subject": "oph",
      "kind": "past",
      "topic": "Rubeosis iridis",
      "stem": "What is the diagnosis shown in this anterior-segment photograph?",
      "correct": "D",
      "explanationAr": "تُظهر الصورة أوعية دموية جديدة شعاعية على القزحية حول الحدقة؛ وتُسمّى هذه العلامة rubeosis iridis أو تَوَعّي القزحية.",
      "image": "assets/ospe/research/past_rubeosis.png",
      "imageAlt": "صورة للجزء الأمامي من العين تُظهر أوعية دموية شعاعية جديدة على القزحية.",
      "source": "Final OSPE OPhtha, second term #28 — previous exam",
      "sourcePage": "1",
      "lectureReference": "Notes, L12-retinal disorders, p. 15 — neovascular terminology",
      "options": [
        {
          "letter": "A",
          "text": "Iris bombe"
        },
        {
          "letter": "B",
          "text": "Posterior synechiae"
        },
        {
          "letter": "C",
          "text": "Ectropion uveae"
        },
        {
          "letter": "D",
          "text": "Rubeosis iridis (iris neovascularization)"
        }
      ]
    },
    {
      "id": "extra-oph-glaucoma-disc",
      "subject": "oph",
      "kind": "extra",
      "priority": "foundation",
      "topic": "Glaucomatous optic-disc changes",
      "stem": "Which optic-disc change is most clearly shown in this fundus photograph?",
      "correct": "A",
      "explanationAr": "تُظهر الصورة حُفيرة بصرية متسعة مع ترقّق الحافة العصبية الشبكية، وهي من تغيرات القرص البصري في الجلوكوما. أُدرجت هذه الإضافة بأولوية تأسيسية أقل وفق ترتيب المراجعة الذي حددته.",
      "image": "assets/ospe/research/extra_glaucoma_disc.png",
      "imageAlt": "صورة قاع عين تُظهر حُفيرة بصرية متسعة وترقق الحافة العصبية الشبكية.",
      "source": "Ophthalmology — Glaucoma lecture",
      "sourcePage": "2",
      "lectureReference": "Glaucoma lecture (oph-L6), p. 2 — glaucomatous optic-disc changes",
      "options": [
        {
          "letter": "A",
          "text": "Enlarged vertical cup-to-disc ratio with neuroretinal-rim thinning"
        },
        {
          "letter": "B",
          "text": "Optic-disc edema with blurred margins"
        },
        {
          "letter": "C",
          "text": "Physiologic cupping with a preserved neuroretinal rim"
        },
        {
          "letter": "D",
          "text": "Diffuse optic-disc pallor with a small cup"
        }
      ]
    },
    {
      "id": "extra-oph-retinal-detachment",
      "subject": "oph",
      "kind": "extra",
      "priority": "week",
      "topic": "Retinal detachment",
      "stem": "A fundus photograph is shown. Which diagnosis best explains the elevated, folded retinal tissue?",
      "correct": "A",
      "explanationAr": "تُظهر الصورة نسيجًا شبكيًا مرتفعًا ومجعّدًا، بما يتوافق مع انفصال الشبكية عن الظهارة الصباغية. هذه إضافة من محاضرة شبكية لاحقة، لذا أُدرجت ضمن أولوية الأسبوع.",
      "image": "assets/ospe/research/extra_retinal_detachment.png",
      "imageAlt": "صورة قاع عين تُظهر شبكية مرتفعة ذات طيات ومظهر انفصال شبكي.",
      "source": "Notes, L12-retinal disorders — lecture",
      "sourcePage": "4",
      "lectureReference": "Retinal Disorders lecture, p. 4 — retinal detachment",
      "options": [
        {
          "letter": "A",
          "text": "Retinal detachment"
        },
        {
          "letter": "B",
          "text": "Retinoschisis"
        },
        {
          "letter": "C",
          "text": "Choroidal detachment"
        },
        {
          "letter": "D",
          "text": "Vitreous hemorrhage"
        }
      ]
    },
    {
      "id": "extra-oph-eight-ball-hyphema",
      "subject": "oph",
      "kind": "extra",
      "priority": "week",
      "topic": "Ocular trauma — hyphema",
      "stem": "Which diagnosis best describes the anterior-chamber appearance shown in the image?",
      "correct": "C",
      "explanationAr": "يملأ الدم الحجرة الأمامية بالكامل في الصورة، وهذا يُسمّى hyphema كاملة أو Eight-ball hyphema. أما الـhypopyon فهو تجمّع التهابي أبيض/مصفر.",
      "image": "assets/ospe/research/extra_ocular_trauma.png",
      "imageAlt": "صورة مقرّبة لعين تُظهر دمًا يملأ الحجرة الأمامية بالكامل.",
      "source": "Optha final + OSPE #27 term 2 — previous exam image; lecture-verified",
      "sourcePage": "Previous exam p. 8; lecture p. 10",
      "lectureReference": "Notes, L13 — ocular trauma & emergencies, p. 10",
      "options": [
        {
          "letter": "A",
          "text": "Layered hyphema with an inferior blood level"
        },
        {
          "letter": "B",
          "text": "Hypopyon due to acute anterior uveitis"
        },
        {
          "letter": "C",
          "text": "Eight-ball hyphema (complete filling of the anterior chamber with blood)"
        },
        {
          "letter": "D",
          "text": "Vitreous hemorrhage obscuring the red reflex"
        }
      ]
    }
  ]
};
