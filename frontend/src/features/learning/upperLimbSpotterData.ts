export type UpperLimbSpotterId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type UpperLimbSpotterKind = 'BONE' | 'MUSCLE' | 'MUSCLE REGION' | 'MUSCLE GROUP' | 'WRIST STRUCTURE';

export interface UpperLimbSpotter {
  readonly id: UpperLimbSpotterId;
  readonly name: string;
  readonly region: string;
  readonly kind: UpperLimbSpotterKind;
  /** Pixel offsets relative to the top-left origin of the 1679x937 atlas image. */
  readonly x: number;
  readonly y: number;
  readonly question: string;
  readonly answer: string;
  readonly facts: readonly string[];
  readonly tip: string;
  readonly referenceTitle: string;
  readonly referenceUrl: string;
}

/** Pixel dimensions and center anchor of `/medical-assets/upper-limb-atlas-clean.png`. */
export const UPPER_LIMB_ATLAS_WIDTH = 1679;
export const UPPER_LIMB_ATLAS_HEIGHT = 937;
export const UPPER_LIMB_ATLAS_ANCHOR_X = 840;
export const UPPER_LIMB_ATLAS_ANCHOR_Y = 469;

export const upperLimbSpotters: UpperLimbSpotter[] = [
  {
    id: 'A',
    name: 'Clavicle',
    region: 'Shoulder girdle · bone',
    kind: 'BONE',
    x: 936,
    y: 69,
    question: 'Identify the curved bone across the top of the shoulder. What joint does its lateral end form?',
    answer: 'The clavicle. Its lateral end meets the acromion at the acromioclavicular (AC) joint.',
    facts: [
      'Links the upper limb to the axial skeleton at the sternoclavicular joint.',
      'Acts as a horizontal strut holding the scapula laterally so the arm can move freely away from the trunk.',
      'The junction of medial two-thirds and lateral one-third is the most common site of fracture.'
    ],
    tip: 'Locate the whole bone before naming either end; remember it has no medullary cavity.',
    referenceTitle: 'StatPearls — Clavicle Anatomy',
    referenceUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK525990/'
  },
  {
    id: 'B',
    name: 'Deltoid',
    region: 'Shoulder · muscle',
    kind: 'MUSCLE',
    x: 811,
    y: 153,
    question: 'Identify the large muscle covering the shoulder. Name its main action and nerve supply.',
    answer: 'Deltoid. Its multipennate middle fibers abduct the arm from 15° to 90°; it is supplied by the axillary nerve (C5, C6).',
    facts: [
      'Forms the rounded contour of the shoulder; atrophy causes loss of shoulder roundness.',
      'Anterior fibers flex & internally rotate; posterior fibers extend & externally rotate.',
      'Intramuscular injections are administered into the bulky middle fibers to avoid the axillary nerve.'
    ],
    tip: 'For active arm abduction between 15° and 90°, focus on the multipennate middle fibers.',
    referenceTitle: 'StatPearls — Deltoid Muscle',
    referenceUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK537056/'
  },
  {
    id: 'C',
    name: 'Scapula',
    region: 'Shoulder girdle · bone',
    kind: 'BONE',
    x: 939,
    y: 163,
    question: 'Identify the flat shoulder-girdle bone. Which cavity on it receives the humeral head?',
    answer: 'Scapula. Its pear-shaped glenoid cavity articulates with the head of the humerus forming the glenohumeral joint.',
    facts: [
      'The acromion and coracoid process are prominent anterior/superior projections of the scapula.',
      'Provides broad attachment sites for the 4 rotator cuff muscles (SITS: Supraspinatus, Infraspinatus, Teres minor, Subscapularis).',
      'The glenoid labrum deepens the shallow socket to provide joint stability.'
    ],
    tip: 'The glenoid cavity is notoriously shallow compared with the humeral head, predisposing to anterior dislocation.',
    referenceTitle: 'StatPearls — Scapula Anatomy',
    referenceUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK538319/'
  },
  {
    id: 'D',
    name: 'Biceps brachii region',
    region: 'Anterior arm · muscle',
    kind: 'MUSCLE REGION',
    x: 830,
    y: 339,
    question: 'The pin is over the anterior arm muscle region. What two primary movements are produced by biceps brachii?',
    answer: 'Biceps brachii is a powerful supinator of the flexed forearm and a major flexor of the elbow joint.',
    facts: [
      'Short head originates from coracoid process; long head tendon passes intracapsularly through bicipital groove.',
      'Supplied by the musculocutaneous nerve (C5, C6).',
      'Bicipital aponeurosis extends medially to protect brachial artery and median nerve during venipuncture.'
    ],
    tip: 'Biceps is the most powerful supinator when the elbow is bent at 90 degrees.',
    referenceTitle: 'StatPearls — Biceps Muscle Anatomy',
    referenceUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK482410/'
  },
  {
    id: 'E',
    name: 'Flexor retinaculum',
    region: 'Wrist · fibrous band',
    kind: 'WRIST STRUCTURE',
    x: 825,
    y: 702,
    question: 'Identify the strong transverse band across the palmar wrist. What canal does it roof, and what nerve is vulnerable beneath it?',
    answer: 'Flexor retinaculum (transverse carpal ligament). It forms the roof of the carpal tunnel transmitting the median nerve.',
    facts: [
      'Attached laterally to scaphoid & trapezium; attached medially to pisiform & hook of hamate.',
      'Transmits the median nerve along with 9 tendons (4 FDS, 4 FDP, 1 FPL).',
      'Compression beneath this band causes Carpal Tunnel Syndrome (CTS) with nighttime paresthesias in lateral 3½ fingers.'
    ],
    tip: 'Palmar cutaneous branch of median nerve passes superficial to the retinaculum, sparing palm sensation in CTS.',
    referenceTitle: 'StatPearls — Wrist Joint & Carpal Tunnel',
    referenceUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK545198/'
  },
  {
    id: 'F',
    name: 'Thenar eminence',
    region: 'Hand · thumb base',
    kind: 'MUSCLE GROUP',
    x: 866,
    y: 780,
    question: 'Identify the fleshy muscular prominence at the base of the thumb. Name its muscles and typical motor innervation.',
    answer: 'Thenar eminence, composed of Abductor Pollicis Brevis (APB), Flexor Pollicis Brevis (FPB), and Opponens Pollicis; innervated by the recurrent branch of the median nerve (C8, T1).',
    facts: [
      'Enables true thumb opposition, which is vital for human fine-motor precision and grasp.',
      'Chronic severe carpal tunnel syndrome leads to atrophy (wasting) of the thenar eminence, resulting in "ape-thumb" deformity.',
      'Deep head of FPB and Adductor pollicis are supplied by the deep branch of the ulnar nerve.'
    ],
    tip: 'Remember "OAF": Opponens pollicis, Abductor pollicis brevis, Flexor pollicis brevis (superficial).',
    referenceTitle: 'StatPearls — Hand Thenar Muscles',
    referenceUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK580533/'
  }
];
