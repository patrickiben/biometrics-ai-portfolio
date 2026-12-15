# Study planning reference

Use these codes in a [study specification](README.md). The prompts are starting points for a review. The protocol defines the scientific question, and each authority determines its own remit.

## Protocol phase labels

Keep the exact protocol terminology. Early Phase 1 includes exploratory work historically called Phase 0 in the [ClinicalTrials.gov glossary](https://clinicaltrials.gov/study-basics/glossary). The letters a, b and c can have different meanings across protocols. The suggestions below need review even when a label matches.

For example, the [3b/4 study](https://clinicaltrials.gov/study/NCT06585241) describes both parts in its title and carries a Phase 4 registry classification. The [1/2/3 study](https://clinicaltrials.gov/study/NCT04912843) carries structured Phase 2 and Phase 3 classifications. Keep an independent field for registry or submission classification in the study records.

| Label | Suggested focus | Planning question |
| --- | --- | --- |
| 0 | Exploratory exposure | Specify the assay range, microdose objective and limits of extrapolation to therapeutic exposure. |
| 1 | Safety and exposure | Define evaluable participants, review windows, exposure limits and who can authorize progression. |
| 2 | Proof of activity | State the target effect, reference rate, futility rule and uncertainty tolerated before continuing. |
| 3 | Confirmatory evidence | Freeze the primary estimand, analysis sets, error control, missingness assumptions and sensitivity analyses. |
| 4 | Postmarketing evidence | Align the safety or effectiveness question to the exposed population, comparator, risk window and follow-up. |
| 1a | Initial cohorts | Specify sentinel timing, stagger rules and how incomplete observation windows affect escalation. |
| 1b | Expansion or repeat dosing | Check dose and population carryover from earlier cohorts and specify accumulation and late toxicity review. |
| 1c | Additional pharmacology | State what the protocol calls 1c and justify the population, interaction or bridging contrast. |
| 2a | Signal detection | Separate exploratory endpoints from the continuation criterion and assess false selection under the null. |
| 2b | Dose or regimen selection | Model the dose response and quantify wrong-selection risk, including ties and toxicity trade-offs. |
| 2c | Extended evidence | Define the protocol-specific objective, follow-up duration and evidence still needed before confirmation. |
| 3a | Pivotal evidence | Reconcile endpoints, estimands, regional consistency and multiplicity across the proposed claim family. |
| 3b | Additional evidence | Map supportive versus confirmatory objectives, timing relative to filing and which pooled analyses may change. |
| 3c | Additional protocol-defined stage | Confirm the intended evidence role, target population and independence from earlier analyses. |
| na | Phase not applicable | Record why a drug phase does not apply, the study type, intended use and appropriate evidence standard. |
| extension | Long-term follow-up | Reconcile rollover eligibility, original assignment, survivorship, exposure changes and time origins. |
| custom | Protocol-defined stage | Document the purpose, evidence needed, population, decision threshold and link to the other stages. |

### Examples of terminology in protocol titles

These examples illustrate documented labels. The planner accepts other sequences, including repeated parts and extension studies. A combined label does not authorize statistical pooling.

| Label | Study record |
| --- | --- |
| 0/I | [NCT06072586](https://clinicaltrials.gov/study/NCT06072586) |
| Ia/Ib | [NCT05184816](https://clinicaltrials.gov/study/NCT05184816) |
| Ib/IIa | [NCT02110355](https://clinicaltrials.gov/study/NCT02110355) |
| I/IIa | [NCT02421185](https://clinicaltrials.gov/study/NCT02421185) |
| Ib/II | [NCT00415155](https://clinicaltrials.gov/study/NCT00415155) |
| I/II/III | [NCT04912843](https://clinicaltrials.gov/study/NCT04912843) |
| IIa/IIb | [NCT03038243](https://clinicaltrials.gov/study/NCT03038243) |
| II/III | [NCT05125809](https://clinicaltrials.gov/study/NCT05125809) |
| IIb/III | [NCT01002417](https://clinicaltrials.gov/study/NCT01002417) |
| IIIb/IV | [NCT06585241](https://clinicaltrials.gov/study/NCT06585241) |
| Ic | [NCT01358162](https://clinicaltrials.gov/study/NCT01358162) |
| IIc | [NCT05766267](https://clinicaltrials.gov/study/NCT05766267) |
| IIIc | [NCT02736175](https://clinicaltrials.gov/study/NCT02736175) |

## Designs

| Code | Meaning | Review task |
| --- | --- | --- |
| `parallel` | Independent parallel arms | Verify allocation, stratification, baseline adjustment and analysis as assigned. |
| `single` | Single arm | Justify the benchmark and quantify differences in eligibility, ascertainment, follow-up and background therapy. |
| `dose` | Dose escalation or expansion | Define cohort sizes, dose levels, toxicity windows, evaluability, escalation, replacement and stopping rules. |
| `crossover` | Crossover or fixed sequence | Map sequence, period and within-participant effects. Check washout, carryover and incomplete pairs. |
| `cluster` | Cluster randomized | Specify recruitment timing, unit of inference, intracluster correlation, variable sizes and few-cluster correction. |
| `stepped` | Stepped wedge | Model calendar time, transition periods, within-cluster dependence and exposure lag. |
| `factorial` | Factorial | Define main and interaction contrasts, pooling assumptions and power under meaningful interactions. |
| `platform` | Platform, basket or umbrella | Map cohorts, eligibility changes, shared controls, borrowing limits and calendar-time drift. |
| `observational` | Observational cohort or registry | Align eligibility, exposure and follow-up at time zero. Diagnose confounding, overlap and informative loss. |
| `casecontrol` | Case-control | Reconstruct risk-set sampling, index dates, exposure lookback and matching factors before choosing the model. |
| `diagnostic` | Diagnostic accuracy | Define the reference standard, paired observations, indeterminate tests and verification bias. |
| `device` | Device or performance study | Justify performance goals, learning curves, operator effects, device versions and failure attribution. |
| `other` | Other design | Describe the sampling unit, assignment, dependence, target contrast and analysis restrictions. |

## Endpoints

| Code | Meaning | Review task |
| --- | --- | --- |
| `binary` | Binary response | Specify the event, assessment window, denominator and handling of unknown status. Compare risk contrasts with sensitivity to missing outcomes. |
| `continuous` | Continuous measure | Fix units, baseline, visit window and covariates. Check residuals, outliers and baseline-adjusted versus raw change. |
| `survival` | Time to event | Define origin, event hierarchy, competing risks and censoring dates. Assess nonproportional hazards and numbers at risk. |
| `rate` | Events per person-time | Define distinct episodes and at-risk time, validate offsets and assess overdispersion and within-person recurrence. |
| `longitudinal` | Repeated measures | Specify visit contrasts, covariance, treatment by time, missingness after withdrawal and a sensitivity model. |
| `ordinal` | Ordered categories | Fix the direction, thresholds and handling of death. Evaluate proportional odds or specify alternative contrasts. |
| `count` | Counts or recurrent events | Define the observation period, repeated-event process, excess zeros and follow-up after a terminal event. |
| `pk` | PK, PD or bioequivalence | Specify analytes, actual times, limits of quantification, transformations, within-participant effects and acceptance criteria. |
| `safety` | Safety or tolerability | Reconcile exposed participants, treatment-emergent windows, severity and repeat events by dose and exposure. |
| `vaccine` | Immunogenicity | Specify assays, lower limits, baseline serostatus, paired samples and response thresholds. |
| `accuracy` | Sensitivity and specificity | Trace true status, denominators and threshold selection. Quantify uncertainty including repeated measurements. |
| `pro` | Clinical or patient-reported outcome | Verify instrument version, scoring direction, meaningful change, translations, incomplete items and proxy use. |
| `other` | Other endpoint | Define measurement, scale, target summary, assessment window, estimator and verification example. |

## Study features

| Code | Meaning | Review task |
| --- | --- | --- |
| `adaptive` | Adaptive | Prespecify permitted changes, access to interim data, simulation scenarios, estimation bias, power and false positive control. |
| `seamless` | Seamless | Separate operational continuity from inferential reuse. Justify stage weights, selection adjustment and the evidence eligible for pooling. |
| `interim` | Group sequential | Set information times, boundaries, overrun handling, adjusted intervals and error spending at every look. |
| `superiority` | Superiority | Prespecify direction, null contrast, family of tests and the smallest effect worth detecting. |
| `ni` | Noninferiority | Justify the margin from historical evidence, assay sensitivity and constancy. Contrast estimands under adherence deviations. |
| `equivalence` | Equivalence | Justify both margins, the effect scale and interval decision rule. Verify the estimand against both bounds. |
| `bayes` | Bayesian | Specify priors and borrowing, prior-data conflict safeguards, posterior thresholds and frequentist operating characteristics. |
| `pragmatic` | Pragmatic or decentralized | Check enrollment reach, crossover, adherence, site effects, remote measurement and differential ascertainment. |
| `rwe` | Real-world evidence | Specify data provenance, coding validity, target trial, time zero, negative controls and residual confounding analyses. |
| `external` | External comparator | Align eligibility and time zero, justify exchangeability, inspect overlap and quantify unmeasured bias. |
| `biomarker` | Biomarker enrichment | Freeze the assay, cutoff and test strategy for enriched and overall populations before outcome access. |
| `pediatric` | Pediatric extrapolation | Justify source and target similarity, maturation effects, age strata and extrapolation uncertainty. |
| `regional` | Multiregional trial | Prespecify region pooling and allocation, treatment by region summaries, consistency criteria and effect modifiers. |
| `sad` | SAD or MAD | Review single versus multiple exposure, dose escalation, between-cohort timing, accumulation and steady-state rules. |
| `bridge` | Bridging or biosimilarity | Justify reference products, population transport, assay comparability and similarity margins on the chosen scale. |
| `longterm` | Extension or surveillance | Reconcile prior and new exposure, delayed events, observation gaps and differential attrition. |

## Therapeutic areas and populations

Choose all that apply. For an additional area use `{"id":"custom","name":"Specialty","note":"Measurement question"}`.

| Code | Area | Endpoint example | Independent check |
| --- | --- | --- | --- |
| `oncology` | Oncology | Time from randomization to disease progression or death | Reconcile scan dates, missed assessments, new therapy and deaths with prespecified event and censoring rules. |
| `cardiovascular` | Cardiovascular disease | Time to first cardiovascular death, myocardial infarction or stroke | Reconcile adjudicated components and same-day ties. Distinguish noncardiovascular deaths from loss to follow-up. |
| `neurology` | Neurology | Seizures per 28 recorded diary days | Check the minimum diary coverage rule and distinguish unrecorded days from days without seizures. |
| `infectious` | Infectious diseases | Proportion with clinical cure at the test-of-cure visit | Reconcile culture results, assessment windows and additional antimicrobials. Account for participants without a baseline isolate. |
| `vaccines` | Vaccines | Incidence of first laboratory-confirmed symptomatic disease after the defined immune-response window | Rebuild time at risk from dose, symptom and testing dates. Check the handling of cases before the window opens. |
| `allergy` | Allergy | Mean daily symptom and rescue medication score during pollen season | Check each diary component, local season dates and days with missing medication use. |
| `hematology` | Hematology | Proportion free of red cell transfusion during weeks 9 to 16 | Reconcile transfusion dates across facilities. Identify deaths and incomplete observation before classifying response. |
| `immunology` | Immunology | Time to first protocol-defined autoimmune flare | Reconstruct flares from symptom, laboratory and treatment records. Separate rescue therapy from routine dose changes. |
| `rheumatology` | Rheumatology | Change in tender joint count from baseline to week 12 | Confirm that examiners used the same joint set. Distinguish unassessed joints from nontender joints. |
| `dermatology` | Dermatology | Proportion achieving a prespecified reduction in skin lesion area at week 16 | Match anatomical sites over time and check the baseline denominator, measurement units and use of topical rescue therapy. |
| `respiratory` | Respiratory and pulmonary disease | Moderate or severe asthma exacerbations per person-year | Apply the episode separation rule to adjacent visits and steroid courses. Reconcile time under observation. |
| `psychiatry` | Psychiatry and mental health | Change in depression symptom score from baseline to week 8 | Verify the scale version, scoring direction, missing items and whether rater changes coincide with a score shift. |
| `endocrine` | Endocrinology and diabetes | Change in HbA1c in percentage points at week 24 | Verify laboratory unit conversions and sampling windows. Check how the analysis treats additional glucose-lowering therapy. |
| `metabolic` | Metabolic disease and obesity | Percentage change in body weight from baseline to week 52 | Recompute individual changes using consistent weight units. Track post-discontinuation measurements and bariatric procedures. |
| `renal` | Nephrology | Annual change in estimated glomerular filtration rate | Confirm equation versions and units. Check slope start dates, acute shifts, dialysis, transplant and death. |
| `gastroenterology` | Gastroenterology | Proportion in clinical and endoscopic remission at week 12 | Align diary and endoscopy windows. Check participants with only one component observed and reconcile central and site readings. |
| `hepatology` | Hepatology | Time to first hepatic decompensation | Check each qualifying event against prior history. Resolve how transplant and death affect the analysis. |
| `ophthalmology` | Ophthalmology | Change in best-corrected visual acuity in letters at week 48 | Confirm the study eye, chart and visit. If both eyes contribute, account for within-participant dependence. |
| `otology` | Ear, nose and throat disorders | Change in pure-tone hearing threshold in decibels at month 6 | Verify test frequencies and ear selection. Distinguish no response at the equipment limit from a missing test. |
| `musculoskeletal` | Musculoskeletal disease and orthopedics | Time to first confirmed fragility fracture | Reconcile imaging and incident dates. Separate repeat imaging of the same fracture from a new event. |
| `pain` | Pain management | Change in mean daily pain intensity over the final treatment week | Recalculate weekly averages from eligible diary days. Check the timing of rescue analgesia relative to each rating. |
| `reproductive` | Reproductive health and fertility | Proportion of randomized participants with a live birth by 18 months | Distinguish participant, treatment cycle and embryo denominators. Count a multiple delivery once for a participant-level outcome. |
| `obstetrics` | Obstetrics and maternal health | Proportion of pregnancies ending in delivery before 37 completed weeks | Verify gestational dating, pregnancy losses and multifetal pregnancies. Link infant outcomes to the correct pregnancy. |
| `pediatrics` | Pediatrics and adolescent health | Change in height-for-age z score at 12 months | Check age, measurement technique, growth reference and transitions between age bands. |
| `urology` | Urology | Change in daily incontinence episodes at week 12 | Reconcile diary duration and valid days. Identify catheter use before treating a zero count as symptom resolution. |
| `transplant` | Transplantation | Proportion alive with a functioning graft at one year | Check recipient and graft identifiers, retransplantation, death with a functioning graft and last documented function. |
| `critical` | Critical care and emergency medicine | Days alive and free of invasive ventilation through day 28 | Rebuild ventilation intervals across transfers and reintubations. Verify the rules for partial days and deaths. |
| `rare` | Rare diseases | Time to loss of a prespecified functional milestone | Verify baseline ability and the confirmation rule. For historical comparisons, align time origins, eligibility and visit frequency. |
| `genetics` | Genetic disorders and gene therapies | Proportion maintaining a functional response through year 2 | Reconcile response onset, confirmation and durability visits. Identify repeat treatment and gaps in long-term follow-up. |
| `dental` | Dental and oral health | Change in mean periodontal pocket depth in millimeters at month 6 | Match teeth and measurement sites. Account for extracted teeth and correlation among sites within a participant. |
| `nutrition` | Nutrition and digestive support | Days free of parenteral nutrition during the first 90 days | Verify start and stop dates across care settings. Resolve partial days, discharge and death in the endpoint definition. |
| `addiction` | Substance use disorders | Proportion with sustained abstinence during weeks 9 to 12 | Reconcile self-reports and test windows. Apply the prespecified rule for missed or discordant tests. |
| `geriatrics` | Geriatrics and frailty | Falls per person-year during follow-up | Check duplicate reports from participants and caregivers. Reconcile hospitalization, institutional care and deaths with time at risk. |
| `surgery` | Surgery and anesthesiology | Proportion with a major complication within 30 days of surgery | Confirm the index procedure, severity criteria and readmission coverage. Account for randomized participants who never undergo surgery. |
| `rehabilitation` | Rehabilitation and physical medicine | Change in six-minute walk distance in meters at week 12 | Confirm course length and assistive devices. Distinguish inability to walk, early test termination and missing assessments. |

## Regulatory authorities

The links below were checked on 15 December 2026. Check the effective version, product, pathway, country, local advice and language for the intended use. These are independent review prompts. Agency applicability and compliance remain open until the study team resolves them.

Use `{"id":"custom","name":"Authority","source":"Document, version and date","note":"Open question"}` for any additional authority.

| Code | Official source | Region | Question for the local team |
| --- | --- | --- | --- |
| `fda` | [FDA](https://www.fda.gov/industry/fda-data-standards-advisory-board/study-data-standards-resources) | United States | Which review center, study start date and submission type determine the applicable data standards and technical conformance checks? |
| `ema` | [EMA](https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-advice-protocol-assistance) | European Union | Which endpoint or design questions warrant EMA scientific advice, and which trial decisions belong to the participating Member States? |
| `mhra` | [MHRA](https://www.gov.uk/guidance/clinical-trials-for-medicines-apply-for-approval-in-the-uk) | United Kingdom | Does the UK application summarize novel or adaptive design elements consistently with the protocol and statistical analysis plan? |
| `pmda` | [PMDA](https://www.pmda.go.jp/english/review-services/reviews/0002.html) | Japan | Which studies and analysis datasets fall within Japanese electronic submission guidance, and which validation issues need consultation? |
| `hc` | [Health Canada](https://www.canada.ca/en/health-canada/services/drugs-health-products/drug-products/applications-submissions/guidance-documents/clinical-trials/clinical-trial-sponsors-applications.html) | Canada | Does the drug clinical trial application guidance cover this phase and product, or is a separate route needed for the planned Canadian study? |
| `tga` | [TGA](https://www.tga.gov.au/resources/guidance/australian-clinical-trial-handbook) | Australia | Does the study involve unapproved therapeutic goods, and how would the CTN or CTA pathway affect review of the protocol and monitoring plan? |
| `nmpa` | [NMPA](https://english.nmpa.gov.cn/2022-06/30/c_785628_3.htm) | China | Which protocol updates and results need reconciliation with the Chinese drug trial registry and disclosure record? |
| `anvisa` | [ANVISA](https://www.gov.br/anvisa/pt-br/assuntos/medicamentos/pesquisaclinica/regulamentacao) | Brazil | Does the trial support a Brazilian medicine registration, and which local trial rules apply to the proposed evidence and protocol changes? |
| `cdsco` | [CDSCO](https://cdsco.gov.in/opencms/opencms/en/Drugs/Investigational-New-Drugs-/) | India | Which Indian review route applies to the investigational product, and how does the proposed Indian enrollment support the trial objectives? |
| `sahpra` | [SAHPRA](https://www.sahpra.org.za/clinical-trials-application-and-report-forms/) | South Africa | Which participant counts and safety summaries belong in the current South African trial reporting forms, and how will they reconcile with global totals? |
| `hsa` | [HSA](https://www.hsa.gov.sg/other-regulations/clinical-trials/regulatory-guidances/) | Singapore | Which locally adopted guidelines apply to the control group, estimand and Singapore contribution to a multiregional trial? |
| `mfds` | [MFDS](https://www.mfds.go.kr/eng/wpge/m_17/denofile.do) | South Korea | Does the Korean product pathway call for clinical efficacy and safety data, bioequivalence evidence or another justification? |
| `tfda` | [TFDA](https://www.fda.gov.tw/ENG/lawContent.aspx?cid=5060&id=3032) | Taiwan | Do the local trial proposal and protocol agree on eligibility, recruitment numbers, outcome assessment and statistical methods? |
| `medsafe` | [Medsafe](https://www.medsafe.govt.nz/Medicines/clinical-trials.asp) | New Zealand | Does the proposed change clarify the protocol or alter the planned analysis, and what local review does that distinction trigger? |
| `swissmedic` | [Swissmedic](https://www.swissmedic.ch/en/market-access/clinical-trials/clinical-trials.html) | Switzerland | Which Swiss clinical trial category applies, and how will changes to endpoints or monitoring be reflected in trial submissions and reports? |
| `sfda` | [SFDA](https://www.sfda.gov.sa/en/guide/regulation-and-requirements-conducting-clinical-trials-drug) | Saudi Arabia | Which Saudi drug trial provisions apply to this protocol, and do the site targets and planned analysis populations agree across the application? |
| `cofepris` | [COFEPRIS](https://www.gob.mx/cofepris/documentos/ensayos-clinicos?idiom=es) | Mexico | Does a change to the primary outcome or sample size affect the Mexican protocol amendment and related consent documents? |
| `anmat` | [ANMAT](https://www.argentina.gob.ar/anmat/regulados/investigaciones-clinicas-farmacologicas) | Argentina | Does the study seek registration in Argentina, and how will the analysis distinguish treatment discontinuation from withdrawal of consent? |
| `nafdac` | [NAFDAC](https://nafdac.gov.ng/wp-content/uploads/Files/Resources/Guidelines/Clinical_Guidelines_2024/Guidelines-for-Clinical-Trial-Application-in-Nigeria.pdf) | Nigeria | Can each protocol endpoint be derived from the case report forms accompanying the Nigerian clinical trial application? |
| `ppb` | [PPB](https://web.pharmacyboardkenya.org/download/guidelines-for-the-conduct-of-clinical-trials-in-kenya/) | Kenya | Which items in the Kenyan protocol submission checklist need statistical input, and where is the recruitment target justified? |
| `bpom` | [BPOM](https://registrasiobat.pom.go.id/daftar-produk/artikel/daftar-file-uji-klinik) | Indonesia | Can the Indonesian sites trace endpoint derivations to source assessments under the applicable local good clinical practice guidance? |
| `npra` | [NPRA](https://npra.gov.my/index.php/en/component/content/article/168-english/application-form-clinical-trial/1728-guidelines-for-clinical-trial.html) | Malaysia | Does the trial need a CTIL or CTX application, and do local cohort sizes and dosing schedules match the planned product quantities? |
| `titck` | [TİTCK](https://www.titck.gov.tr/faaliyetalanlari/ilac/klinik-arastirmalar) | Türkiye | Which outcomes and participant counts need reconciliation between the Turkish trial portal, protocol and results summary? |
| `eda` | [EDA](https://www.edaegypt.gov.eg/media/4nphsrk0/guideline-for-good-regulatory-oversight-of-clinical-trials-by-egyptian-drug-authority-v2.pdf) | Egypt | Does a revised interim analysis affect the protocol amendment, safety review schedule or reporting package in Egypt? |
