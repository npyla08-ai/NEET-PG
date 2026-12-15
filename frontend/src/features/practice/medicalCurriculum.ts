import { catalog } from '../../lib/catalog';

export const NEET_PG_SUBJECTS = [
  'Anatomy',
  'Physiology',
  'Biochemistry',
  'Pharmacology',
  'Pathology',
  'Microbiology',
  'Forensic Medicine',
  'Community Medicine',
  'ENT',
  'Ophthalmology',
  'General Medicine',
  'General Surgery',
  'Obstetrics & Gynaecology',
  'Pediatrics',
  'Orthopedics',
  'Dermatology',
  'Psychiatry',
  'Radiology',
  'Anesthesiology',
] as const;

export type NeetPgSubject = typeof NEET_PG_SUBJECTS[number];

// Grouped anatomy curriculum derived from the unverified planning catalog (`anatomy-plan.json`).
export type AnatomySectionGroup = {
  sectionId: string;
  sectionTitle: string;
  units: Array<{ id: string; title: string }>;
};

const unitsByChapter = new Map<string, Array<{ id: string; title: string }>>();
for (const u of catalog.units) {
  const list = unitsByChapter.get(u.chapterId) ?? [];
  list.push({ id: u.id, title: u.title });
  unitsByChapter.set(u.chapterId, list);
}

export const ANATOMY_GROUPS: AnatomySectionGroup[] = catalog.sections
  .map(section => ({
    sectionId: section.id,
    sectionTitle: section.title,
    units: section.chapterIds.flatMap(chapterId => unitsByChapter.get(chapterId) ?? []),
  }))
  .filter(group => group.units.length > 0);

// Curated high-yield NEET-PG subtopics for other subjects
const HIGH_YIELD_MODULES_MAP = {
  Physiology: [
    'General & Cellular Physiology',
    'Nerve & Muscle Physiology',
    'Cardiovascular System (CVS) & Hemodynamics',
    'Respiratory Mechanics & Gas Exchange',
    'Renal Physiology & Acid-Base Balance',
    'Neurophysiology & Synaptic Transmission',
    'Endocrine System & Hormonal Control',
    'Gastrointestinal Physiology & Digestion',
  ],
  Biochemistry: [
    'Enzymes & Enzyme Kinetics',
    'Carbohydrate Metabolism & Glycolysis/Krebs Cycle',
    'Lipid Metabolism, Ketogenesis & Lipoproteins',
    'Amino Acid & Protein Metabolism',
    'Molecular Biology, DNA Replication & Transcription',
    'Vitamins, Minerals & Trace Elements',
    'Inborn Errors of Metabolism',
    'Clinical Biochemistry & Liver/Kidney Function Tests',
  ],
  Pharmacology: [
    'General Pharmacology & Pharmacokinetics',
    'Autonomic Nervous System (ANS)',
    'Cardiovascular System Drugs & Antihypertensives',
    'Central Nervous System (CNS) & Neuropharmacology',
    'Antimicrobial Agents, Antibiotics & Antivirals',
    'Chemotherapy of Neoplastic Diseases',
    'Autacoids & Anti-inflammatory Drugs',
    'Endocrine Pharmacology (Insulin, Steroids, Thyroid)',
  ],
  Pathology: [
    'General Pathology: Cell Injury, Necrosis & Apoptosis',
    'Inflammation, Wound Healing & Repair',
    'Hemodynamic Disorders, Thrombosis & Shock',
    'Neoplasia, Oncogenes & Tumor Markers',
    'Hematology: Anemias & Leukemia',
    'Cardiovascular & Respiratory Pathology',
    'Renal & Gastrointestinal Pathology',
    'Immunopathology & Amyloidosis',
  ],
  Microbiology: [
    'General Bacteriology & Bacterial Genetics',
    'Systemic Bacteriology: Gram Positive & Negative',
    'Virology: Hepatitis, HIV, Arboviruses & Herpes',
    'Medical Mycology: Superficial & Deep Mycoses',
    'Medical Parasitology: Protozoa & Helminths',
    'Immunology: Hypersensitivity & Autoimmunity',
    'Hospital Acquired Infections & Sterilization',
  ],
  'Forensic Medicine': [
    'Forensic Thanatology & Postmortem Changes',
    'Mechanical Injuries, Firearms & Regional Trauma',
    'Violent Asphyxial Deaths (Hanging, Strangulation, Drowning)',
    'Forensic Toxicology: Common Poisons & Antidotes',
    'Medical Jurisprudence, Ethics & Consent',
    'Sexual Offences & Virginity Examination',
  ],
  'Community Medicine': [
    'Epidemiology Principles & Study Designs',
    'Biostatistics & Sampling Methods',
    'National Health Programmes of India',
    'Communicable & Infectious Disease Control',
    'Non-Communicable Diseases & Risk Factors',
    'Maternal, Child Health & Family Welfare',
    'Environmental Health & Occupational Medicine',
    'Nutrition, Dietetics & Public Health',
  ],
  ENT: [
    'Diseases of the External & Middle Ear',
    "Otosclerosis, Ménière's Disease & Sensorineural Hearing Loss",
    'Diseases of the Nose & Paranasal Sinuses (Sinusitis, Polyps)',
    'Epistaxis & Nasopharyngeal Carcinoma',
    'Diseases of the Pharynx & Tonsillitis',
    'Diseases of the Larynx, Vocal Cords & Stridor',
    'Audiology & Vestibular Function Testing',
  ],
  Ophthalmology: [
    'Disorders of the Cornea & Conjunctiva (Keratitis, Ulcers)',
    'Cataract: Types, Etiology & Surgical Techniques',
    'Glaucoma: Open Angle & Angle Closure Mechanisms',
    'Retinal Disorders, Retinopathy (Diabetic/Hypertensive) & Detachment',
    'Uveitis & Intraocular Inflammation',
    'Optic Nerve Diseases, Papilledema & Optic Neuritis',
    'Strabismus, Amblyopia & Refractive Errors',
  ],
  'General Medicine': [
    'Cardiology: Acute Coronary Syndrome, Heart Failure & Arrhythmias',
    'Pulmonology: COPD, Asthma, Pneumonia & Tuberculosis',
    'Gastroenterology & Hepatology: Cirrhosis, GI Bleed, Hepatitis',
    'Nephrology: AKI, CKD, Glomerulonephritis & Electrolytes',
    'Neurology: Stroke, Epilepsy, Neuropathy & Meningitis',
    'Endocrinology: Diabetes Mellitus, Thyroid & Adrenal Disorders',
    'Infectious Diseases: Malaria, Dengue, Typhoid & Sepsis',
    'Rheumatology: Rheumatoid Arthritis, SLE & Vasculitis',
  ],
  'General Surgery': [
    'Fluid, Electrolytes, Shock & Blood Transfusion',
    'Wound Healing, Surgical Infections & Sepsis',
    'Trauma & Advanced Trauma Life Support (ATLS)',
    'Thyroid, Parathyroid & Neck Swellings',
    'Breast Diseases, Benign Lesions & Breast Carcinoma',
    'Abdominal Wall, Inguinal & Ventral Hernias',
    'Acute Abdomen, Appendicitis & Peritonitis',
    'Gastrointestinal, Biliary & Pancreatic Surgery',
    'Vascular Surgery: Arterial Occlusion, DVT & Varicose Veins',
  ],
  'Obstetrics & Gynaecology': [
    'Normal Pregnancy, Physiological Changes & Antenatal Care',
    'High Risk Pregnancy: Pre-eclampsia, Eclampsia & GDM',
    'Antepartum & Postpartum Hemorrhage (APH & PPH)',
    'Mechanism of Normal Labor, Malpresentations & Dystocia',
    'Menstrual Disorders, PCOS & Infertility Workup',
    'Cervical Cancer Screening & Cervical Carcinoma',
    'Endometrial Hyperplasia, Carcinoma & Fibroids',
    'Ovarian Tumors & Benign Cysts',
  ],
  Pediatrics: [
    'Normal Growth & Developmental Milestones',
    'Neonatology: Neonatal Resuscitation, Jaundice & RDS',
    'Infant Feeding, Malnutrition (SAM/MAM) & Rickets',
    'Pediatric Infectious Diseases & National Immunization Schedule',
    'Diarrheal Diseases, Dehydration & Oral Rehydration',
    'Pediatric Pulmonology: Croup, Bronchiolitis & Asthma',
    'Congenital Heart Diseases: Cyanotic & Acyanotic',
  ],
  Orthopedics: [
    'General Principles of Fractures, Healing & Nonunion',
    'Fractures & Dislocations of Upper Limb (Clavicle, Humerus, Radius)',
    'Fractures of Lower Limb, Femoral Neck & Pelvis',
    'Pediatric Fractures & Epiphyseal Injuries (Salter-Harris)',
    'Infections of Bone & Joint: Osteomyelitis & Septic Arthritis',
    'Bone Tumors: Benign & Malignant Lesions',
    "Spinal Disorders: TB Spine (Pott's Disease) & Disc Prolapse",
  ],
  Dermatology: [
    'Psoriasis, Lichen Planus & Papulosquamous Disorders',
    'Vesiculobullous Disorders: Pemphigus & Pemphigoid',
    'Bacterial & Fungal Skin Infections (Pyoderma, Dermatophytosis)',
    'Viral Skin Infections (Herpes, Warts, Molluscum)',
    'Leprosy: Classification, Clinical Features & Lepra Reactions',
    'Sexually Transmitted Infections (Syphilis, Chancroid, Herpes)',
  ],
  Psychiatry: [
    'Schizophrenia & Other Psychotic Disorders',
    'Mood Disorders: Major Depressive Disorder & Bipolar Disorder',
    'Anxiety Disorders, Panic Disorder, Phobias & OCD',
    'Substance Use Disorders: Alcohol, Opioids & Tobacco',
    'Somatoform & Dissociative Disorders',
    'Childhood & Adolescent Psychiatric Disorders (ADHD, Autism)',
  ],
  Radiology: [
    'Chest X-Ray: Systematic Reading, Consolidation, Pleural Effusion',
    'Musculoskeletal Radiology: Fractures & Joint Pathologies',
    'Abdominal Plain Radiographs: Intestinal Obstruction, Pneumoperitoneum',
    'Ultrasound Principles: FAST Exam & Obstetrics USG',
    'Emergency CT Head: Hemorrhage, Infarct & Trauma Signs',
    'MRI Basics: T1/T2 Weighting & Musculoskeletal/Spine Imaging',
  ],
  Anesthesiology: [
    'Pre-anesthetic Evaluation & ASA Physical Status Classification',
    'Airway Assessment, Intubation & Difficult Airway Management',
    'Inhalational & Intravenous Anesthetic Agents',
    'Neuromuscular Blocking Drugs & Reversal Agents',
    'Spinal & Epidural Anesthesia Techniques & Complications',
    'Cardiopulmonary Resuscitation: BLS & ACLS Guidelines',
  ],
} satisfies Record<Exclude<NeetPgSubject, 'Anatomy'>, string[]>;

export const HIGH_YIELD_SUBJECT_MODULES: Record<string, string[]> = HIGH_YIELD_MODULES_MAP;
