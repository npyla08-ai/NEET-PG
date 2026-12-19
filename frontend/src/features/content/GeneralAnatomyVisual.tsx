import { useState, type CSSProperties } from 'react';
import { useLanguage, useTranslatedObject } from '../i18n/translationContext';

type VisualItem = {
  id: string;
  label: string;
  title: string;
  summary: string;
  bullets: string[];
};

const PLANE_ITEMS: VisualItem[] = [
  {
    id: 'sagittal',
    label: 'Sagittal Plane',
    title: 'Sagittal Plane · Mediolateral (Transverse) Axis',
    summary: 'Divides body vertically into right and left parts. A median (midsagittal) plane divides into equal halves.',
    bullets: [
      'Axis: Mediolateral (horizontal left-to-right axis)',
      'Primary movements: Flexion and Extension (e.g., elbow flexion, nodding "yes")',
      'CT/MRI view: Shows AP thickness and craniocaudal extent (e.g., midline brainstem, pituitary)',
    ],
  },
  {
    id: 'coronal',
    label: 'Coronal (Frontal) Plane',
    title: 'Coronal Plane · Anteroposterior (AP) Axis',
    summary: 'Passes vertically perpendicular to sagittal plane, dividing anterior (ventral) from posterior (dorsal).',
    bullets: [
      'Axis: Anteroposterior (front-to-back axis)',
      'Primary movements: Abduction and Adduction; lateral flexion of trunk',
      'Clinical tie-in: Coronal sinus CT cuts visualize ostiomeatal complex & middle ear',
    ],
  },
  {
    id: 'transverse',
    label: 'Transverse (Axial) Plane',
    title: 'Transverse Plane · Longitudinal (Vertical) Axis',
    summary: 'Cross-sectional horizontal plane dividing superior (cranial) from inferior (caudal) parts.',
    bullets: [
      'Axis: Vertical / Longitudinal axis',
      'Primary movements: Medial & lateral rotation (shoulder/hip), pronation/supination, atlanto-axial rotation',
      'Standard CT/MRI convention: Viewed from the feet looking upward (patient Right is on viewer Left)',
    ],
  },
];

const MOVEMENT_ITEMS: VisualItem[] = [
  {
    id: 'flexion',
    label: 'Flexion / Extension',
    title: 'Flexion & Extension (Sagittal Plane)',
    summary: 'Flexion decreases the angle between two ventral surfaces (except knee & ankle plantarflexion); extension straightens it.',
    bullets: [
      'Knee exception: Flexion moves leg posteriorly; extension moves it anteriorly',
      'Ankle convention: Dorsiflexion lifts toes upward; plantarflexion points toes downward',
      'Thumb exception: Flexion moves thumb across palm toward 5th digit (coronal plane!)',
    ],
  },
  {
    id: 'abduction',
    label: 'Abduction / Adduction',
    title: 'Abduction & Adduction (Coronal Plane)',
    summary: 'Movement away from (abduction) or toward (adduction) the midline reference line (3rd finger in hand; 2nd toe in foot).',
    bullets: [
      'Hand reference axis: 3rd digit (middle finger) — DAB abducts, PAD adducts',
      'Foot reference axis: 2nd digit (second toe)',
      'Shoulder elevation above 90° combines glenohumeral + scapular upward rotation',
    ],
  },
  {
    id: 'pronation',
    label: 'Pronation / Supination',
    title: 'Forearm Pronation & Supination (Proximal/Distal Radioulnar)',
    summary: 'Radius rotates obliquely across a stationary ulna around an axis from radial head to ulnar styloid.',
    bullets: [
      'Supination: Biceps brachii (with elbow flexed) & Supinator — radius & ulna lie parallel',
      'Pronation: Pronator teres & Pronator quadratus (prime initiator) — radius crosses ulna',
      'Subtalar foot equivalent: Eversion (~pronation) vs Inversion (~supination)',
    ],
  },
];

const SURFACE_ITEMS: VisualItem[] = [
  {
    id: 'ruq',
    label: 'Transpyloric Plane (L1)',
    title: 'Addison’s Transpyloric Plane — Lower Border of L1',
    summary: 'Midway between jugular notch and pubic symphysis (or midway between xiphoid & umbilicus).',
    bullets: [
      'Passes through: Pylorus of stomach, Fundus of gallbladder, Neck of pancreas, Hilum of kidneys (L1)',
      'Vascular landmarks: Origin of Superior Mesenteric Artery (SMA) & Portal Vein formation behind pancreatic neck',
      'Tip of 9th costal cartilage lies right at this horizontal plane (Murphy sign site!)',
    ],
  },
  {
    id: 'umbilical',
    label: 'Subcostal (L3) & Supracristal (L4)',
    title: 'Subcostal (L3) & Supracristal / Intercristal (L4) Planes',
    summary: 'Key horizontal planes anchoring lumbar puncture and lower abdominal viscera.',
    bullets: [
      'Supracristal plane (top of iliac crests): Spine of L4 vertebra & Aortic bifurcation',
      'Lumbar puncture safe window: L3–L4 or L4–L5 interspace (below conus medullaris ending at L1–L2 in adults)',
      'Intertubercular plane (L5): Iliac tubercles; marks confluence of common iliac veins -> IVC',
    ],
  },
  {
    id: 'sternal',
    label: 'Sternal Angle (T4–T5)',
    title: 'Manubriosternal Joint — Angle of Louis (T4–T5 Disc)',
    summary: 'Most crucial thoracic surface landmark separating superior from inferior mediastinum.',
    bullets: [
      '2nd costal cartilage articulates laterally — standard starting point for counting ribs',
      'Tracheal bifurcation (carina), beginning & end of aortic arch, azygos vein joining SVC',
      'Upper border of heart / pulmonary trunk bifurcation sits at this exact plane',
    ],
  },
];

const CHAPTER_VISUALS: Record<string, { eyebrow: string; heading: string; items: VisualItem[] }> = {
  'ANAT-S01-C02-U01': {
    eyebrow: 'HISTOLOGY & EMBRYOLOGY FOUNDATIONS',
    heading: 'Four Primary Tissues & Germ Layer Derivatives',
    items: [
      { id: 'epi', label: 'Epithelial', title: 'Epithelial Tissue (All 3 Germ Layers)', summary: 'Avascular sheet of polarized cells on a basement membrane; nourished by diffusion from lamina propria.', bullets: ['Ectoderm: Epidermis, cornea, oral/anal canal lining', 'Mesoderm: Endothelium (blood vessels), Mesothelium (pleura/peritoneum), renal tubules', 'Endoderm: GI tract, respiratory mucosa, liver/pancreas parenchyma'] },
      { id: 'conn', label: 'Connective', title: 'Connective Tissue (Mesoderm + Neural Crest)', summary: 'Abundant extracellular matrix (ground substance + collagen/elastic fibers) with scattered cells.', bullets: ['Proper (loose/dense), Cartilage, Bone, Blood/Lymph, Adipose', 'Type I collagen: Bone, tendon, skin, dentin, scar tissue', 'Neural crest exception: Head & neck mesenchyme, odontoblasts'] },
      { id: 'musc', label: 'Muscular & Nervous', title: 'Contractile & Excitable Tissues', summary: 'Muscle (Mesoderm except iris sphincter/dilator = neuroectoderm); Nervous tissue (Ectoderm / Neural tube & crest).', bullets: ['Skeletal (striated, multinucleate periphery), Cardiac (intercalated discs, central single nucleus), Smooth (spindle, non-striated)', 'CNS neurons/oligodendrocytes: Neural tube; PNS Schwann cells & DRG: Neural crest; Microglia: Mesoderm!'] },
    ],
  },
  'ANAT-S01-C02-U02': {
    eyebrow: 'INTERCELLULAR JUNCTIONS & POLARITY',
    heading: 'Epithelial Junctional Complex (Apical → Basal)',
    items: [
      { id: 'tight', label: 'Tight & Adherens', title: 'Zonula Occludens & Zonula Adherens', summary: 'Continuous circumferential belt sealing paracellular space and anchoring actin cytoskeleton.', bullets: ['Tight junction (Claudins, Occludins): Prevents paracellular leak; defines blood-brain & blood-testis barriers', 'Adherens junction (E-cadherin + beta-catenin -> actin): Loss of E-cadherin promotes epithelial metastasis!'] },
      { id: 'desmo', label: 'Desmosome & Hemidesmosome', title: 'Spot Welds Resisting Mechanical Shear', summary: 'Anchor intermediate filaments (keratin) across neighboring cells or onto basement membrane.', bullets: ['Desmosome (Desmoglein/Desmocollin -> keratin): Autoantibodies against Desmoglein 1 & 3 cause Pemphigus vulgaris', 'Hemidesmosome (Integrin alpha6-beta4 -> laminin): Autoantibodies cause Bullous pemphigoid (subepidermal blister!)'] },
      { id: 'gap', label: 'Gap Junctions', title: 'Nexus / Connexon Electrical & Metabolic Channels', summary: 'Hexameric connexin pores (6 subunits = 1 connexon) allowing direct ion & second-messenger passage.', bullets: ['Essential in cardiac intercalated discs (electrical syncytium), smooth muscle, and lens fibers', 'Connexin-26 mutation: Most common cause of congenital sensorineural deafness'] },
    ],
  },
  'ANAT-S01-C02-U03': {
    eyebrow: 'CARTILAGE MATRIX & CLINICAL CORRELATION',
    heading: 'Hyaline vs Elastic vs Fibrocartilage Comparator',
    items: [
      { id: 'hyaline', label: 'Hyaline (Type II)', title: 'Hyaline Cartilage — Smooth & Glassy', summary: 'Most abundant cartilage; Type II collagen; surrounded by perichondrium EXCEPT articular & epiphyseal plates.', bullets: ['Sites: Articular surfaces, costal cartilages, trachea/bronchi rings, epiphyseal growth plates, fetal skeleton', 'Key exam fact: Calcifies with advancing age (e.g., thyroid/cricoid cartilage, costal cartilages)'] },
      { id: 'elastic', label: 'Elastic (Type II + Elastin)', title: 'Elastic Cartilage — Flexible Recoil', summary: 'Yellowish matrix packed with elastic fibers + Type II collagen; always has perichondrium; NEVER calcifies.', bullets: ['Sites: Pinna of ear, external acoustic meatus, auditory (Eustachian) tube, epiglottis, corniculate & cuneiform cartilages', 'Clinical note: Pinna perichondritis causes "cauliflower ear" if hematoma strips perichondrium'] },
      { id: 'fibro', label: 'Fibrocartilage (Type I + II)', title: 'Fibrocartilage — Tensile Shock Absorber', summary: 'Dense bundles of Type I collagen + small Type II chondrocyte clusters; NO perichondrium.', bullets: ['Sites: Intervertebral discs (annulus fibrosus), pubic symphysis, knee menisci, TMJ/SCJ articular discs, glenoid & acetabular labra', 'Clinical link: Avascular inner two-thirds of meniscus heals poorly after bucket-handle tear'] },
    ],
  },
  'ANAT-S01-C03-U01': {
    eyebrow: 'OSTEOLOGY & ARTERIAL SUPPLY',
    heading: 'Parts of a Growing Long Bone & Blood Supply',
    items: [
      { id: 'metaphysis', label: 'Metaphysis Hairpin Loops', title: 'Metaphysis — Site of Hematogenous Osteomyelitis', summary: 'Nutrient artery end-branches make sharp hairpin turns into slow, dilated venous sinusoids beneath the physis.', bullets: ['Sluggish blood flow + sparse macrophages -> bacteria (S. aureus) settle in metaphysis of children!', 'Epiphyseal plate blocks spread into epiphysis AFTER ~1 year of age (joint capsule overlap risks septic arthritis if metaphysis is intracapsular, e.g., hip/proximal femur!)'] },
      { id: 'nutrient', label: 'Nutrient Artery Rule', title: 'Nutrient Foramen Direction ("Toward Elbow, Away from Knee")', summary: 'Diaphyseal nutrient artery runs oblique toward the slower-growing end and away from the dominant growing end.', bullets: ['Upper limb growing ends: Shoulder (proximal humerus) & Wrist (distal radius/ulna) -> canals point toward elbow', 'Lower limb growing ends: Knee (distal femur & proximal tibia) -> canals point away from knee', 'Periosteal vessels supply outer 1/3 cortex; nutrient artery supplies marrow + inner 2/3 cortex'] },
    ],
  },
  'ANAT-S01-C03-U02': {
    eyebrow: 'OSSIFICATION & GROWTH PLATE ZONES',
    heading: 'Endochondral Growth Plate (Physis) — 5 Zones',
    items: [
      { id: 'endo', label: '5 Physeal Zones', title: 'Epiphyseal → Metaphyseal Sequence', summary: 'Reserve -> Proliferative (coins stacked; GH/IGF-1 driven) -> Hypertrophic (where Salter-Harris fractures split!) -> Calcified cartilage -> Ossification.', bullets: ['Rickets defect: Thick, disorganized, unmineralized Zone of Provisional Calcification (cupping/fraying)', 'Achondroplasia (FGFR3 gain-of-function): Markedly stunted Zone of Proliferation', 'Scurvy: Weak Zone of Ossification / osteoid (Pelkan spur, Wimberger ring)'] },
      { id: 'intra', label: 'Intramembranous Exceptions', title: 'Primary vs Secondary Centers & Membranous Bones', summary: 'Intramembranous ossification develops directly from mesenchyme without a cartilage model.', bullets: ['Membranous bones: Flat bones of skull vault, facial bones, CLAVICLE (first bone to ossify: 5th–6th week IUL; mixed ossification!), mandible', 'Secondary ossification center at birth: Distal femur (medicolegal sign of term fetus ~38–40 weeks!)'] },
    ],
  },
  'ANAT-S01-C03-U03': {
    eyebrow: 'MARROW DISTRIBUTION & SESAMOIDS',
    heading: 'Red-to-Yellow Marrow Shift & Sesamoid Functions',
    items: [
      { id: 'marrow', label: 'Red Marrow Sites (Adults)', title: 'Axial Conversion & Bone Marrow Biopsy', summary: 'At birth all bones hold hematopoietic red marrow; in adults active red marrow retreats to axial skeleton + proximal limb girdles.', bullets: ['Adult sites: Iliac crest (preferred biopsy/aspirate), sternum (manubrium/body), vertebrae, ribs, skull diploë, proximal femur/humerus', 'Neumann law: Conversion proceeds distal-to-proximal; reconversion in hemolytic anemia goes proximal-to-distal'] },
      { id: 'sesamoid', label: 'Sesamoid & Pneumatic Bones', title: 'Pulley Mechanics & Paranasal Resonance', summary: 'Sesamoid bones ossify inside tendons over bony prominences, increasing lever arm torque and preventing tendon wear.', bullets: ['Largest sesamoid: Patella (quadriceps tendon); Pisiform (FCU tendon); Hallux 1st MTP pair; Fabella (lateral gastrocnemius)', 'Note: Sesamoids lack periosteum and ossify postnatally — bipartite patella mimics fracture!'] },
    ],
  },
  'ANAT-S01-C04-U01': {
    eyebrow: 'STRUCTURAL CLASSIFICATION OF JOINTS',
    heading: 'Fibrous vs Cartilaginous vs Synovial Architecture',
    items: [
      { id: 'fibrous', label: 'Fibrous (Synarthroses)', title: 'Sutures, Syndesmosis & Gomphosis', summary: 'Bones united directly by dense fibrous connective tissue; minimal or zero movement.', bullets: ['Sutures: Skull vault only (coronal, sagittal); obliterate with age (synostosis)', 'Syndesmosis: Distal tibiofibular joint, interosseous membranes (forearm/leg)', 'Gomphosis: Peg-and-socket tooth root anchored by periodontal ligament'] },
      { id: 'cart', label: '1° vs 2° Cartilaginous', title: 'Synchondrosis vs Symphysis (MIDLINE!)', summary: 'Primary (Hyaline) ossifies with maturity; Secondary (Fibrocartilage) is permanent and strictly midline.', bullets: ['Primary synchondrosis: 1st sternocostal joint, epiphyseal growth plates, spheno-occipital synchondrosis', 'Secondary symphysis: Pubic symphysis, intervertebral discs, manubriosternal joint (all midline!)'] },
    ],
  },
  'ANAT-S01-C04-U02': {
    eyebrow: 'SYNOVIAL BIOMECHANICS',
    heading: '6 Synovial Subtypes & Stability Determinants',
    items: [
      { id: 'subtypes', label: '6 Subtypes & Axes', title: 'Uniaxial, Biaxial & Polyaxial Synovial Joints', summary: 'Articular hyaline cartilage + synovial fluid (hyaluronan by Type B synoviocytes; macrophages = Type A).', bullets: ['Uniaxial: Hinge (elbow, IP) & Pivot (median atlanto-axial, proximal radioulnar)', 'Biaxial: Ellipsoid/Condylar (wrist, MCP) & Saddle (1st carpometacarpal — opposition!)', 'Multiaxial: Ball-and-socket (shoulder, hip); Nonaxial/gliding: Plane (acromioclavicular, intercarpal)'] },
      { id: 'stability', label: 'Stability Factors', title: 'Bony vs Ligamentous vs Muscular + Hilton Pack Position', summary: 'Hip sacrifices mobility for deep acetabular bony stability; Shoulder sacrifices stability for mobility, relying on Rotator Cuff muscles.', bullets: ['Close-packed position: Maximal joint congruency & taut ligaments (e.g., full knee extension with screw-home locking)', 'Loose-packed position: Capsule most relaxed, holds max effusion (hip flexed ~30°, abducted, externally rotated)'] },
    ],
  },
  'ANAT-S01-C04-U03': {
    eyebrow: 'HILTON’S LAW & REFERRED JOINT PAIN',
    heading: 'Shared Motor, Articular & Cutaneous Innervation',
    items: [
      { id: 'hilton', label: 'Hilton’s Triad Flow', title: 'One Nerve Trunk = Muscles + Capsule + Overlying Skin', summary: 'Protects joints automatically: mechanoreceptors in the stretched capsule trigger protective spasm of muscles moving that joint.', bullets: ['Classic exam case: Child with hip pathology (Perthes disease / SCFE) presents with MEDIAL KNEE PAIN via Obturator nerve!', 'Shoulder pathology -> C5 dermatome (regimental badge / lateral arm) via Axillary & Suprascapular nerves', 'Articular cartilage itself has NO nerves and NO blood vessels'] },
    ],
  },
  'ANAT-S01-C05-U01': {
    eyebrow: 'MUSCLE FASCICLE ARCHITECTURE',
    heading: 'Force vs Range of Motion Trade-Off',
    items: [
      { id: 'parallel', label: 'Parallel / Strap / Fusiform', title: 'Maximum Excursional Shortening (Range of Motion)', summary: 'Long sarcomere chains parallel to pull axis; lower force per anatomical area but wide excursion.', bullets: ['Strap: Sartorius (longest muscle!), Rectus abdominis (tendinous intersections)', 'Fusiform: Biceps brachii; Digastric (two bellies in series)'] },
      { id: 'pennate', label: 'Pennate & Multipennate', title: 'Maximum Force via Physiological Cross-Sectional Area', summary: 'Short oblique fibers pack far more sarcomeres per volume; high force, shorter excursion.', bullets: ['Unipennate: Flexor pollicis longus, palmar interossei; Bipennate: Rectus femoris, dorsal interossei', 'Multipennate: Deltoid (acromial fibers) — extreme power for initial abduction!', 'Cruciate/Spiral: Sternocleidomastoid, Pectoralis major (twists before humerus insertion)'] },
    ],
  },
  'ANAT-S01-C05-U02': {
    eyebrow: 'ANATOMICAL LEVERS & FUNCTIONAL ROLES',
    heading: '1st, 2nd & 3rd Class Levers in Human Movement',
    items: [
      { id: 'l1', label: '1st & 2nd Class Levers', title: '1st Class (F in Middle) vs 2nd Class (Load in Middle)', summary: '1st balances posture; 2nd gives greatest mechanical advantage for lifting heavy load with less effort.', bullets: ['1st Class (E–F–L): Atlanto-occipital joint nodding head (nuchal muscles pull occiput vs facial weight)', '2nd Class (F–L–E): Standing on tiptoes — MTP ball = Fulcrum, Body Weight = Load, Gastrocnemius/Soleus = Effort'] },
      { id: 'l3', label: '3rd Class (Most Common)', title: '3rd Class (F–E–L): Built for Speed & Range', summary: 'Effort acts between fulcrum and load; sacrifices force advantage (<1) to produce huge distal velocity.', bullets: ['Example: Elbow flexion by Biceps brachii/Brachialis lifting weight in hand', 'Functional roles: Prime mover (Agonist), Antagonist (eccentric brake), Synergist (prevents unwanted motion), Fixator (stabilizes scapula)'] },
    ],
  },
  'ANAT-S01-C05-U03': {
    eyebrow: 'SURGICAL INCISIONS & SUPERFICIAL FASCIA',
    heading: 'Langer’s Cleavage Lines & Specialized Superficial Fascia',
    items: [
      { id: 'langer', label: 'Langer’s Tension Lines', title: 'Parallel Incisions Heal with Thin Linear Scars', summary: 'Dermal collagen bundles align along predictable cleavage lines (generally transverse on neck/trunk, longitudinal on limbs).', bullets: ['Incision ALONG Langer lines: Skin edges oppose effortlessly -> minimal scarring (e.g., Kocher neck incision)', 'Incision ACROSS Langer lines: Retracting collagen pulls edges apart -> hypertrophic/wide scar!'] },
      { id: 'fascia', label: 'Superficial Fascia Exceptions', title: 'Areas Lacking Fat & Specialized Fascial Sheets', summary: 'Normally blends adipose tissue + cutaneous nerves/vessels; modified at special sites.', bullets: ['Fat ABSENT in: Eyelids, external ear, penis, scrotum, clitoris (blood/edema spreads rapidly -> black eye / scrotal swelling!)', 'Replaced by smooth muscle: Dartos (scrotum); Muscular layer in face (Platysma & facial expression muscles); Membranous Scarpa -> Colles'] },
    ],
  },
  'ANAT-S01-C05-U04': {
    eyebrow: 'DEEP FASCIA & OSTEOFASCIAL COMPARTMENTS',
    heading: 'Inelastic Compartment Boundaries & Compartment Syndrome',
    items: [
      { id: 'comp', label: 'Compartment Cross-Section', title: 'Rigid Deep Fascia + Bone -> Venous Pump vs Syndrome', summary: 'Intermuscular septa attach deep fascia to periosteum, dividing limbs into tight, non-compliant compartments.', bullets: ['Benefit: Aids venous return during muscle contraction (musculovenous pump)', 'Risk: Trauma/bleeding raises intracompartmental pressure >30 mmHg -> arteriolar collapse, ischemia, Volkmann contracture!', 'ABSENT in: Face (allows facial expression!) and anterior abdominal wall (allows breathing/pregnancy distension!)'] },
    ],
  },
  'ANAT-S01-C06-U01': {
    eyebrow: 'VASCULAR PATTERNS & VENOUS RETURN',
    heading: 'True End-Arteries & Musculovenous Calf Pump',
    items: [
      { id: 'endart', label: 'True vs Functional End-Arteries', title: 'Infarction Vulnerability When Occluded', summary: 'True end-arteries have ZERO precapillary anastomoses; functional end-arteries have anastomoses too small to maintain viability on acute occlusion.', bullets: ['True end-arteries: Central retinal artery (CRAO cherry-red spot!), cortical branches of cerebral arteries, splenic, renal & pulmonary segmental arteries, vasa recta of gut', 'Functional end-arteries: Coronary arteries (RCA/LAD/LCx — sudden occlusion -> MI!)'] },
      { id: 'pump', label: 'Calf Muscle Pump & Perforators', title: 'Unidirectional Venous Valves Against Gravity', summary: 'Normal perforating veins direct blood strictly FROM superficial TO deep veins; valve incompetence causes varicose veins.', bullets: ['Soleus ("peripheral heart") & gastrocnemius squeeze deep tibial/fibular veins upward inside rigid crural fascia', 'Venae comitantes pair around limb arteries -> arterial pulsation also drives venous return + countercurrent heat exchange'] },
    ],
  },
  'ANAT-S01-C06-U02': {
    eyebrow: 'LYMPHATIC DRAINAGE TERRITORIES',
    heading: 'Thoracic Duct (75%) vs Right Lymphatic Duct (25%)',
    items: [
      { id: 'tduct', label: 'Thoracic Duct (Left Angle)', title: 'Drains Both Lower Limbs, Abdomen, Left Thorax, Left Head/Neck & Arm', summary: 'Begins at Cisterna Chyli (L1–L2), ascends through aortic hiatus (T12) to empty into LEFT venous angle (IJV + Subclavian V).', bullets: ['Virchow node / Troisier sign: Left supraclavicular lymph node enlargement from gastric, testicular, or pelvic cancer!', 'Crosses from right to left at vertebral level T5!', 'Lymphatics ABSENT in: CNS, avascular cartilage, cornea, lens, epidermis, inner ear, splenic pulp/marrow'] },
      { id: 'rduct', label: 'Right Lymphatic Duct', title: 'Strictly Upper Right Quadrant Above Diaphragm', summary: 'Short terminal trunk draining ONLY right half of head & neck, right upper limb, and right thoracic wall/pleura/lung.', bullets: ['Empties into RIGHT jugulosubclavian venous angle', 'Cisterna chyli drains intestinal fatty chyle (lacteals) -> milky fluid; rupture in chest causes Chylothorax!'] },
    ],
  },
  'ANAT-S01-C06-U03': {
    eyebrow: 'SPINAL NERVES & DERMATOME MAPS',
    heading: 'Dorsal/Ventral Roots vs Rami & Axial Lines',
    items: [
      { id: 'rami', label: 'Roots (Pure) vs Rami (Mixed)', title: 'How Roots Combine Into Spinal Nerves & Plexuses', summary: 'Dorsal root = pure sensory (cell bodies in DRG); Ventral root = pure motor (cell bodies in anterior horn); BOTH dorsal & ventral RAMI are MIXED!', bullets: ['Dorsal rami: Segmental innervation to intrinsic back muscles & back skin ONLY (never enter limb plexuses!)', 'Ventral rami: Form Cervical, Brachial, Lumbar, Sacral plexuses + Intercostal nerves', 'Dermatome overlap: Cutting 1 spinal nerve barely causes sensory loss due to adjacent segment overlap'] },
    ],
  },
  'ANAT-S01-C06-U04': {
    eyebrow: 'AUTONOMIC NERVOUS SYSTEM OUTFLOW',
    heading: 'Thoracolumbar (Sympathetic) vs Craniosacral (Parasympathetic)',
    items: [
      { id: 'symp', label: 'Sympathetic (T1–L2)', title: 'Short Preganglionic, Long Postganglionic (Except Adrenal)', summary: 'Lateral horn (IML) of T1–L2; synapses in paravertebral sympathetic chain or prevertebral ganglia (celiac/SMA/IMA).', bullets: ['Neurotransmitter rule: Preganglionic = ACh (nicotinic); Postganglionic = Norepinephrine', 'CLASSIC TRAP EXCEPTION: Sweat glands (eccrine) use ACh (muscarinic M3), and Adrenal medulla acts directly as a modified ganglion!'] },
      { id: 'para', label: 'Parasympathetic (CN 3,7,9,10 + S2–S4)', title: 'Long Preganglionic, Terminal Ganglia Inside/Near Organ', summary: 'Strictly rest-and-digest; NO parasympathetic innervation to limb muscles, limb skin, sweat glands, or systemic arterioles!', bullets: ['4 Cranial nerves (1973 = CN X, IX, VII, III) + Pelvic splanchnic nerves (S2–S4 -> hindgut & pelvis)', 'Vagus (CN X) supplies foregut & midgut up to junction of right 2/3 & left 1/3 of transverse colon (Cannon-Bohm point!)'] },
    ],
  },
  'ANAT-S01-C07-U01': {
    eyebrow: 'DIAGNOSTIC IMAGING CONVENTIONS',
    heading: 'Radiograph 5 Densities, CT Axial Viewing & MRI T1 vs T2',
    items: [
      { id: 'ct', label: 'Axial CT / MRI View Rule', title: 'Viewed From Feet Looking Up ("Right on Left")', summary: 'Imagine standing at the foot of the patient’s bed looking up toward their head.', bullets: ['Viewer Left = Patient RIGHT (Liver sits on left side of screen!)', 'Viewer Top = Patient ANTERIOR (Sternum at top; vertebra/spinal canal at bottom)', '5 X-ray densities (black -> white): Air (lungs) < Fat < Soft tissue/Fluid < Bone/Calcium < Metal'] },
      { id: 'mri', label: 'MRI T1 vs T2 Quick Rule', title: 'Water Brightness Separates T2 From T1 Instantly', summary: 'Look at CSF in ventricles/thecal sac or vitreous/bladder to name the sequence in 1 second.', bullets: ['T2 (WW2 = Water is White): CSF bright, edema/inflammation bright -> best for pathology!', 'T1 (1 fat, water dark): CSF dark, subcutaneous/marrow FAT bright -> best for normal anatomy!', 'Cortical bone & air are BLACK (signal void) on BOTH T1 and T2!'] },
    ],
  },
  'ANAT-S01-C07-U02': {
    eyebrow: 'KEY VERTEBRAL & SECTIONAL LANDMARKS',
    heading: 'Master Spine-Level Map (C3 Down to L4)',
    items: [
      { id: 'cervical', label: 'Neck (C3–C6)', title: 'C3 Hyoid · C4–C5 Thyroid · C6 Cricoid (Choke Point!)', summary: 'C6 (lower border of cricoid cartilage) is the busiest bottleneck transition in neck anatomy.', bullets: ['C6 Transitions: Pharynx -> Esophagus; Larynx -> Trachea; Recurrent laryngeal nerve enters larynx', 'Chassaignac (carotid) tubercle sits on C6 transverse process (compress CCA here!)', 'Thoracic duct arches forward around C7'] },
      { id: 'thorax_abd', label: 'Chest & Abdomen (T4–L4)', title: 'T4–T5 Sternal Angle · T8/T10/T12 Diaphragm · L1–L4', summary: 'Diaphragmatic apertures follow the "I Ate (T8) Ten (T10) Eggs At (T12) Twelve" mnemonic.', bullets: ['T8: IVC + Right phrenic nerve (Caval opening, central tendon)', 'T10: Esophagus + Vagal trunks (Right muscular sling)', 'T12: Aorta + Thoracic duct + Azygos vein; L1 = Transpyloric/Conus; L4 = Supracristal/Aortic bifurcation'] },
    ],
  },
};

export function GeneralAnatomyVisual({ unitId }: { unitId: string; sessionId?: string }) {
  const { t } = useLanguage();
  const translatedPlanes = useTranslatedObject(PLANE_ITEMS);
  const translatedMovements = useTranslatedObject(MOVEMENT_ITEMS);
  const translatedSurface = useTranslatedObject(SURFACE_ITEMS);
  const translatedChapters = useTranslatedObject(CHAPTER_VISUALS);

  const isPlanes = unitId === 'ANAT-S01-C01-U01';
  const isMovements = unitId === 'ANAT-S01-C01-U02';
  const isSurface = unitId === 'ANAT-S01-C01-U03';
  const chapterConfig = translatedChapters[unitId];

  const items: VisualItem[] = isPlanes
    ? translatedPlanes
    : isMovements
      ? translatedMovements
      : isSurface
        ? translatedSurface
        : chapterConfig?.items ?? [];

  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  if (items.length === 0) return null;

  const active = items.find((item) => item.id === selectedId) ?? items[0];

  const eyebrow = isPlanes
    ? t('INTERACTIVE 3D PLANES & AXES')
    : isMovements
      ? t('ANIMATED JOINT BIOMECHANICS')
      : isSurface
        ? t('SURFACE & REGIONAL LANDMARKS')
        : chapterConfig.eyebrow;

  const heading = isPlanes
    ? t('Explore Anatomical Planes & Axes')
    : isMovements
      ? t('Interactive Movement Simulator')
      : isSurface
        ? t('Key Thoraco-Abdominal Horizontal Planes')
        : chapterConfig.heading;

  return (
    <figure className="ga-visual-card" aria-label={heading}>
      <div className="ga-visual-head">
        <div>
          <span className="callout-eyebrow" style={{ color: 'var(--accent)' }}>{eyebrow}</span>
          <h3>{heading}</h3>
        </div>
        <span className="badge-soft">{t('Interactive Diagram')}</span>
      </div>

      <div className="ga-visual-controls" role="group" aria-label="Diagram views">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`learning-control ${active.id === item.id ? 'selected' : ''}`}
            aria-pressed={active.id === item.id}
            onClick={() => setSelectedId(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="ga-visual-stage">
        <div className="ga-svg-box">{renderDiagramSvg(unitId, active.id, t)}</div>
        <div className="ga-visual-info" aria-live="polite">
          <h4>{active.title}</h4>
          <p>{active.summary}</p>
          <ul>
            {active.bullets.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}

function renderDiagramSvg(unitId: string, activeId: string, t: (s: string) => string) {
  if (unitId === 'ANAT-S01-C01-U01') {
    const planes: Record<string, { pts: string; axis: string; axisLabel: string }> = {
      sagittal: { pts: '170,35 245,70 245,235 170,200', axis: 'M60 138 H310', axisLabel: 'Mediolateral Axis' },
      coronal: { pts: '100,55 250,55 250,220 100,220', axis: 'M120 185 L250 100', axisLabel: 'AP Axis' },
      transverse: { pts: '70,140 200,95 300,140 170,185', axis: 'M185 28 V252', axisLabel: 'Vertical Axis' },
    };
    const p = planes[activeId] ?? planes.sagittal;
    return (
      <svg viewBox="0 0 360 270" role="img" aria-label="Anatomical planes and axes diagram">
        <g fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2">
          <path d="M70 55H230L300 95V235H140L70 195Z M70 55L140 95H300 M140 95V235 M230 55V195H70 M230 195L300 235" />
        </g>
        <polygon points={p.pts} fill="#15a6ad" fillOpacity="0.42" stroke="#0f766e" strokeWidth="3" className="ga-anim-pulse" />
        <path d={p.axis} stroke="#dc2626" strokeWidth="3" className="ga-anim-flow" />
        <text x="180" y="20" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">{t('Superior (Cranial)')}</text>
        <text x="180" y="260" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">{t('Inferior (Caudal)')}</text>
        <text x="180" y="242" textAnchor="middle" fill="#dc2626" fontSize="11.5" fontWeight="700">{t(p.axisLabel)}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C01-U02') {
    const swingAngle = activeId === 'abduction' ? '-48deg' : activeId === 'pronation' ? '-22deg' : '-38deg';
    return (
      <svg viewBox="0 0 340 240" role="img" aria-label="Animated limb movement mechanics">
        <line x1="170" y1="20" x2="170" y2="220" stroke="currentColor" strokeOpacity="0.25" strokeDasharray="5 4" />
        <circle cx="110" cy="120" r="16" fill="#0f766e" fillOpacity="0.2" stroke="#0f766e" strokeWidth="3" />
        <line x1="60" y1="120" x2="110" y2="120" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeOpacity="0.55" />
        <g className="ga-anim-swing" style={{ ['--swing-angle' as string]: swingAngle } as CSSProperties}>
          <line x1="110" y1="120" x2="235" y2="120" stroke="#0f766e" strokeWidth="10" strokeLinecap="round" />
          <circle cx="235" cy="120" r="8" fill="#15a6ad" />
        </g>
        <path d="M190 120 A 80 80 0 0 0 160 55" fill="none" stroke="#dc2626" strokeWidth="2.5" className="ga-anim-flow" />
        <text x="170" y="28" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">
          {t(activeId === 'flexion' ? 'Sagittal Motion (Angle Decreases)' : activeId === 'abduction' ? 'Coronal Motion (Away from Axis)' : 'Longitudinal Rotation (Radius over Ulna)')}
        </text>
        <text x="110" y="156" textAnchor="middle" fill="currentColor" fontSize="11">{t('Joint Fulcrum')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C01-U03') {
    const yLine = activeId === 'sternal' ? 76 : activeId === 'ruq' ? 140 : 186;
    return (
      <svg viewBox="0 0 320 250" role="img" aria-label="Thoraco-abdominal vertebral plane diagram">
        <rect x="85" y="25" width="150" height="200" rx="28" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="2.5" />
        <line x1="160" y1="30" x2="160" y2="220" stroke="currentColor" strokeOpacity="0.25" strokeDasharray="4 4" />
        <line x1="65" y1="76" x2="255" y2="76" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
        <line x1="65" y1="140" x2="255" y2="140" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
        <line x1="65" y1="186" x2="255" y2="186" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
        <line x1="50" y1={yLine} x2="270" y2={yLine} stroke="#0f766e" strokeWidth="4" className="ga-anim-flow" />
        <circle cx="160" cy={yLine} r="7" fill="#dc2626" className="ga-anim-pulse" />
        <text x="160" y="66" textAnchor="middle" fill="currentColor" fontSize="11">{t('Sternal Angle (T4–T5)')}</text>
        <text x="160" y="130" textAnchor="middle" fill="currentColor" fontSize="11">{t('Transpyloric Plane (L1)')}</text>
        <text x="160" y="176" textAnchor="middle" fill="currentColor" fontSize="11">{t('Supracristal Plane (L4)')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C03-U01' || unitId === 'ANAT-S01-C03-U02') {
    return (
      <svg viewBox="0 0 320 250" role="img" aria-label="Long bone zones and vascular supply">
        <path d="M120 35 C120 18,200 18,200 35 C200 54,185 60,185 75 L185 185 C185 200,200 206,200 222 C200 238,120 238,120 222 C120 206,135 200,135 185 L135 75 C135 60,120 54,120 35 Z" fill="#15a6ad" fillOpacity="0.14" stroke="#0f766e" strokeWidth="2.5" />
        <line x1="125" y1="62" x2="195" y2="62" stroke="#d97706" strokeWidth="5" />
        <path d="M160 155 V76 C160 68,144 68,144 76 V90" fill="none" stroke="#dc2626" strokeWidth="3" className="ga-anim-flow" />
        <path d="M160 155 V76 C160 68,176 68,176 76 V90" fill="none" stroke="#dc2626" strokeWidth="3" className="ga-anim-flow" />
        <text x="210" y="42" fill="currentColor" fontSize="11" fontWeight="700">{t('Epiphysis')}</text>
        <text x="210" y="66" fill="#d97706" fontSize="11" fontWeight="700">{t('Physis (Growth Plate)')}</text>
        <text x="210" y="92" fill="#dc2626" fontSize="11" fontWeight="700">{t('Metaphysis (Hairpin Loops)')}</text>
        <text x="210" y="145" fill="currentColor" fontSize="11" fontWeight="700">{t('Diaphysis (Nutrient Artery)')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C06-U01' || unitId === 'ANAT-S01-C06-U04' || unitId === 'ANAT-S01-C04-U03') {
    const isMusclePump = unitId === 'ANAT-S01-C06-U01' && activeId === 'pump';
    return (
      <svg viewBox="0 0 320 240" role="img" aria-label="Dynamic physiological pathway animation">
        <rect x="35" y="40" width="90" height="160" rx="14" fill="#15a6ad" fillOpacity="0.16" stroke="#0f766e" strokeWidth="2.5" className={isMusclePump ? 'ga-anim-squeeze' : ''} />
        <path d="M125 90 H245" stroke="#dc2626" strokeWidth="3.5" className="ga-anim-flow" />
        <path d="M245 150 H125" stroke="#2563eb" strokeWidth="3.5" className="ga-anim-flow" />
        <circle cx="255" cy="120" r="32" fill="#0f766e" fillOpacity="0.18" stroke="#0f766e" strokeWidth="2.5" className="ga-anim-pulse" />
        <text x="80" y="124" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">
          {t(unitId === 'ANAT-S01-C04-U03' ? 'Motor & Skin' : unitId === 'ANAT-S01-C06-U04' ? (activeId === 'symp' ? 'T1–L2 Cord' : 'CN / S2–S4') : isMusclePump ? 'Calf Muscle' : 'Arterial Inflow')}
        </text>
        <text x="255" y="124" textAnchor="middle" fill="currentColor" fontSize="11.5" fontWeight="700">
          {t(unitId === 'ANAT-S01-C04-U03' ? 'Joint Capsule' : unitId === 'ANAT-S01-C06-U04' ? 'Target Organ' : isMusclePump ? 'Heart Return' : 'Capillary Bed')}
        </text>
        <text x="185" y="80" textAnchor="middle" fill="#dc2626" fontSize="11" fontWeight="700">{t('Efferent / Flow →')}</text>
        <text x="185" y="170" textAnchor="middle" fill="#2563eb" fontSize="11" fontWeight="700">{t('← Return / Reflex')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C02-U02') {
    const hl = activeId === 'tight' ? 68 : activeId === 'desmo' ? 120 : 162;
    return (
      <svg viewBox="0 0 320 230" role="img" aria-label="Epithelial junctional complex stack">
        <rect x="45" y="45" width="95" height="145" rx="8" fill="#15a6ad" fillOpacity="0.14" stroke="#0f766e" strokeWidth="2" />
        <rect x="180" y="45" width="95" height="145" rx="8" fill="#15a6ad" fillOpacity="0.14" stroke="#0f766e" strokeWidth="2" />
        <rect x="35" y="192" width="250" height="16" rx="4" fill="#d97706" fillOpacity="0.28" stroke="#d97706" strokeWidth="2" />
        <line x1="140" y1="68" x2="180" y2="68" stroke="#0f766e" strokeWidth="5" />
        <line x1="140" y1="120" x2="180" y2="120" stroke="#2563eb" strokeWidth="6" />
        <circle cx="160" cy="162" r="9" fill="none" stroke="#dc2626" strokeWidth="3" className="ga-anim-pulse" />
        <circle cx="160" cy={hl} r="14" fill="none" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="4 3" className="ga-anim-pulse" />
        <text x="160" y="28" textAnchor="middle" fill="currentColor" fontSize="11.5" fontWeight="700">{t('Apical Lumen → Basal Lamina')}</text>
        <text x="160" y="222" textAnchor="middle" fill="#d97706" fontSize="11" fontWeight="700">{t('Type IV Basement Membrane')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C05-U02') {
    const isClass3 = activeId === 'l3';
    return (
      <svg viewBox="0 0 320 220" role="img" aria-label="Anatomical lever mechanics simulator">
        <line x1="40" y1="130" x2="280" y2="130" stroke="#0f766e" strokeWidth="8" strokeLinecap="round" className="ga-anim-swing" style={{ ['--swing-angle' as string]: '-12deg' } as CSSProperties} />
        <polygon points={isClass3 ? '50,145 64,170 36,170' : '150,145 164,170 136,170'} fill="#d97706" />
        <circle cx={isClass3 ? 255 : 240} cy="108" r="14" fill="#dc2626" fillOpacity="0.25" stroke="#dc2626" strokeWidth="2.5" />
        <path d={isClass3 ? 'M145 125 V70' : 'M70 125 V70'} stroke="#2563eb" strokeWidth="3.5" className="ga-anim-flow" />
        <text x="160" y="34" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="700">
          {t(isClass3 ? 'Class III (F–E–L): Effort Between Fulcrum & Load' : 'Class I / II Balance & Power Advantage')}
        </text>
        <text x={isClass3 ? 50 : 150} y="190" textAnchor="middle" fill="#d97706" fontSize="11" fontWeight="700">{t('Fulcrum')}</text>
        <text x={isClass3 ? 145 : 70} y="60" textAnchor="middle" fill="#2563eb" fontSize="11" fontWeight="700">{t('Effort ↑')}</text>
        <text x={isClass3 ? 255 : 240} y="86" textAnchor="middle" fill="#dc2626" fontSize="11" fontWeight="700">{t('Load')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C05-U04') {
    return (
      <svg viewBox="0 0 320 230" role="img" aria-label="Osteofascial limb compartment cross-section">
        <circle cx="160" cy="115" r="82" fill="#15a6ad" fillOpacity="0.1" stroke="#0f766e" strokeWidth="4" />
        <circle cx="150" cy="120" r="18" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" />
        <line x1="150" y1="33" x2="150" y2="197" stroke="#0f766e" strokeWidth="3" />
        <line x1="78" y1="120" x2="242" y2="120" stroke="#0f766e" strokeWidth="3" />
        <circle cx="112" cy="78" r="22" fill="#dc2626" fillOpacity="0.24" stroke="#dc2626" strokeWidth="2.5" className="ga-anim-pulse" />
        <text x="112" y="82" textAnchor="middle" fill="#dc2626" fontSize="10.5" fontWeight="700">&gt;30 mmHg</text>
        <text x="202" y="80" textAnchor="middle" fill="currentColor" fontSize="10.5" fontWeight="700">{t('Intermuscular')}</text>
        <text x="202" y="94" textAnchor="middle" fill="currentColor" fontSize="10.5" fontWeight="700">{t('Septa')}</text>
        <text x="160" y="218" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">{t('Inelastic Deep Fascia Crural Stocking')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C06-U02') {
    const isRight = activeId === 'rduct';
    return (
      <svg viewBox="0 0 320 240" role="img" aria-label="Thoracic duct vs Right lymphatic duct drainage territory">
        <rect x="95" y="30" width="130" height="175" rx="22" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        <path d="M95 100 H160 V30 H225 V205 H95 Z" fill={isRight ? '#15a6ad' : '#0f766e'} fillOpacity={isRight ? 0.08 : 0.25} />
        <rect x="95" y="30" width="65" height="70" rx="14" fill="#d97706" fillOpacity={isRight ? 0.35 : 0.08} stroke={isRight ? '#d97706' : 'none'} strokeWidth="2" />
        <path d="M162 170 V82 L188 55" fill="none" stroke="#dc2626" strokeWidth="3.5" className="ga-anim-flow" />
        <text x="128" y="68" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">{t('25% Rt Duct')}</text>
        <text x="190" y="138" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">{t('75% Thoracic Duct')}</text>
        <text x="160" y="224" textAnchor="middle" fill="#dc2626" fontSize="11" fontWeight="700">{t('Crosses R→L at T5 · Virchow Node Left')}</text>
      </svg>
    );
  }

  if (unitId === 'ANAT-S01-C07-U01') {
    const isT2 = activeId === 'mri';
    return (
      <svg viewBox="0 0 320 220" role="img" aria-label="CT axial viewing and MRI signal guide">
        <ellipse cx="160" cy="110" rx="115" ry="80" fill={isT2 ? '#1e293b' : '#0f172a'} stroke="#0f766e" strokeWidth="3" />
        <circle cx="115" cy="108" r="32" fill={isT2 ? '#94a3b8' : '#cbd5e1'} fillOpacity="0.7" />
        <circle cx="205" cy="108" r="24" fill={isT2 ? '#64748b' : '#475569'} fillOpacity="0.7" />
        <circle cx="160" cy="158" r="14" fill={isT2 ? '#f8fafc' : '#020617'} stroke="#38bdf8" strokeWidth="2" className="ga-anim-pulse" />
        <text x="115" y="112" textAnchor="middle" fill="#0f172a" fontSize="10.5" fontWeight="700">{t('Patient RIGHT')}</text>
        <text x="205" y="112" textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontWeight="700">{t('Patient LEFT')}</text>
        <text x="160" y="208" textAnchor="middle" fill="currentColor" fontSize="10.5" fontWeight="700">
          {t(isT2 ? 'T2 MRI: CSF Bright · Axial: Patient R on Left' : 'CT Feet-Up: Patient Right on Viewer Left')}
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 220" role="img" aria-label="Anatomical concept schematic">
      <rect x="28" y="34" width="264" height="152" rx="16" fill="#15a6ad" fillOpacity="0.1" stroke="#0f766e" strokeWidth="2" />
      <circle cx="95" cy="110" r="34" fill="#0f766e" fillOpacity="0.2" stroke="#0f766e" strokeWidth="2.5" className="ga-anim-pulse" />
      <path d="M132 110 H205" stroke="#0f766e" strokeWidth="3.5" className="ga-anim-flow" />
      <rect x="205" y="76" width="66" height="68" rx="12" fill="#2563eb" fillOpacity="0.15" stroke="#2563eb" strokeWidth="2.5" />
      <text x="95" y="114" textAnchor="middle" fill="currentColor" fontSize="11.5" fontWeight="700">{activeId.toUpperCase()}</text>
      <text x="238" y="114" textAnchor="middle" fill="currentColor" fontSize="11.5" fontWeight="700">{t('Clinical Tie')}</text>
      <text x="160" y="205" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="600">{t('Select tabs above to inspect structural & functional comparisons')}</text>
    </svg>
  );
}
