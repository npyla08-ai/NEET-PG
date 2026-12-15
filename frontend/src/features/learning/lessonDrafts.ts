/** Original editorial drafts. References support authoring, not medical sign-off. */
export type DraftSection = { title: string; text: string };
export type RecallPrompt = { question: string; answer: string };
export type DraftReference = { title: string; url: string };
export type DraftMetadata = {
  version: string;
  authoredOn: string;
  reviewStatus: string;
  reviewer: string | null;
};
export type DraftSession = {
  objectives: readonly string[];
  sections: readonly DraftSection[];
  takeaways: readonly string[];
  recall: RecallPrompt;
  references: readonly DraftReference[];
};
export const draftMetadata: DraftMetadata = {
  version: '0.2.0',
  authoredOn: '2026-11-19',
  reviewStatus: 'Awaiting qualified medical review',
  reviewer: null,
};
export const lessonDrafts: Readonly<Record<string, DraftSession | undefined>> = {
  foundations: {
    objectives: ['Distinguish plexus roots from spinal nerve roots.', 'Reconstruct the usual trunk pattern.'],
    sections: [
      { title: 'Start with mixed spinal nerves', text: 'The usual brachial plexus begins with the anterior rami of C5–T1. These rami carry mixed fibres; they are not the isolated anterior motor roots of the spinal cord. The plexus redistributes fibres into peripheral nerves, so one named nerve is not equivalent to one spinal segment.' },
      { title: 'Build the three trunks', text: 'C5 and C6 join as the superior trunk, C7 continues as the middle trunk, and C8 with T1 forms the inferior trunk. The proximal network lies in the neck and passes toward the axilla. Learn the usual arrangement first, then allow for individual variation rather than treating a diagram as a fixed surgical map.' },
    ],
    takeaways: ['Anterior rami C5–T1 form the usual plexus.', 'Five roots feed three trunks: C5–6, C7 and C8–T1.'],
    recall: { question: 'Does “C5 root of the plexus” mean the anterior motor root alone?', answer: 'No. In this context it means the anterior ramus of the mixed C5 spinal nerve.' },
    references: [{ title: 'Polcaro et al. — Anatomy, Head and Neck: Brachial Plexus', url: 'https://www.ncbi.nlm.nih.gov/books/NBK531473/' }],
  },
  relationships: {
    objectives: ['Follow anterior and posterior divisions.', 'Explain how the three cords are formed.'],
    sections: [
      { title: 'Divisions reorganize the fibres', text: 'Each trunk separates into an anterior and a posterior division. This produces six divisions, not three. The anterior divisions of the superior and middle trunks unite as the lateral cord. The anterior division of the inferior trunk continues as the medial cord. All three posterior divisions contribute to the posterior cord.' },
      { title: 'Use a reference structure', text: 'The names lateral, medial and posterior refer to relationships with the axillary artery, conventionally its second part. They do not simply mean left, right and back on a screen. The diagram in this lab describes connectivity; its depth and spacing are illustrative and must not be used to infer an operative relationship.' },
    ],
    takeaways: ['Three trunks produce six divisions.', 'Anterior upper + middle → lateral cord; anterior lower → medial cord.', 'All posterior divisions → posterior cord.'],
    recall: { question: 'Which divisions contribute to the posterior cord?', answer: 'The posterior divisions of the superior, middle and inferior trunks.' },
    references: [{ title: 'Bayot et al. — Anatomy, Shoulder and Upper Limb, Brachial Plexus', url: 'https://www.ncbi.nlm.nih.gov/books/NBK500016/' }],
  },
  branches: {
    objectives: ['Associate each major terminal nerve with its cord.', 'Recognize the two contributions to the median nerve.'],
    sections: [
      { title: 'Terminal branch map', text: 'The lateral cord gives the musculocutaneous nerve and a lateral contribution to the median nerve. The medial cord gives the ulnar nerve and a medial contribution to the median nerve. The posterior cord gives the axillary and radial nerves. A median nerve pathway therefore has contributions from both lateral and medial cords.' },
      { title: 'What this diagram leaves out', text: 'The five terminal nerves are only the main endpoints of this teaching network. Collateral branches arise at other levels, and patterns vary. Use the table to rehearse the cord-to-nerve connections, but do not interpret a missing small branch as an assertion that it does not exist.' },
    ],
    takeaways: ['Lateral cord → musculocutaneous and part of median.', 'Medial cord → ulnar and part of median.', 'Posterior cord → axillary and radial.'],
    recall: { question: 'Why should the median nerve not be assigned to only one cord?', answer: 'It is formed by contributions from the lateral and medial cords.' },
    references: [{ title: 'Brachial plexus anatomy — published anatomical overview', url: 'https://pubmed.ncbi.nlm.nih.gov/15005376/' }],
  },
  clinical: {
    objectives: ['Separate root, plexus and peripheral nerve levels.', 'Use distributions rather than one isolated symptom.'],
    sections: [
      { title: 'Localize before naming a lesion', text: 'A deficit affecting muscles supplied by several terminal nerves can suggest a lesion proximal to those individual nerves. Compare the shared segmental or plexus contributions before selecting a location. Motor findings, sensory distribution and reflexes must be interpreted together; an isolated weakness is not enough to identify a plexus lesion.' },
      { title: 'Keep the model within its limits', text: 'The plexus mixes fibres along its course. This explains why a proximal lesion can affect more than one named nerve and why testing only one movement can miss the pattern. Actual assessment may require clinical examination and electrodiagnostic testing. The lab is a connectivity exercise, not a diagnostic or treatment tool.' },
    ],
    takeaways: ['Compare findings across multiple nerves.', 'Differentiate segmental/root patterns from named peripheral-nerve patterns.'],
    recall: { question: 'Does weakness in two muscles prove a plexus lesion?', answer: 'No. Their nerve and segmental supply, sensory findings, reflexes and the wider clinical assessment must be considered.' },
    references: [{ title: 'Electrodiagnostic Evaluation of Brachial Plexopathies', url: 'https://www.ncbi.nlm.nih.gov/books/NBK562197/' }],
  },
  orientation: {
    objectives: ['Locate cortex and medulla before naming tubules.', 'Distinguish digital zoom from microscope magnification.'],
    sections: [
      { title: 'Begin with the region', text: 'The kidney has an outer cortex and an inner medulla beneath its protective capsule. Cortex has a more granular appearance, while medullary organization is more striated. Start by surveying the architecture before concentrating on an individual tubular profile.' },
      { title: 'Read the image provenance', text: 'The lab includes two photographs identified by their contributor as human kidney cortex and medulla. They are separate fields, not a continuous whole slide. The source does not provide a calibrated scale for our viewer. Increasing digital zoom enlarges existing pixels; it does not create additional microscope resolution or establish a magnification in micrometres.' },
    ],
    takeaways: ['Identify the region before the individual structure.', 'Digital zoom is not calibrated optical magnification.'],
    recall: { question: 'Can a 2× viewer zoom be reported as a microscope objective magnification?', answer: 'No. It only describes enlargement of the displayed photograph.' },
    references: [{ title: 'University of Leeds — Kidney', url: 'https://histology.leeds.ac.uk/home/urinary/kidney/' }],
  },
  cortex: {
    objectives: ['Recognize the components of a renal corpuscle.', 'Compare proximal and distal tubular profiles.'],
    sections: [
      { title: 'Find a renal corpuscle', text: 'A renal corpuscle includes a glomerular capillary tuft and Bowman’s capsule. The capsular space lies between the visceral and parietal layers. At the vascular pole vessels enter and leave; at the urinary pole the capsular space becomes continuous with the proximal tubule. Not every section passes through either pole.' },
      { title: 'Compare neighbouring tubules', text: 'Proximal tubules usually have more strongly staining cytoplasm and a brush border that can make the lumen look irregular. Distal tubules often have a clearer lumen and paler epithelium. Preparation, staining and cutting angle affect these appearances, so use several clues rather than colour alone.' },
    ],
    takeaways: ['A corpuscle is more than the glomerular tuft alone.', 'Brush border and lumen appearance help compare tubules.'],
    recall: { question: 'Must both poles be visible in every renal corpuscle section?', answer: 'No. Visibility depends on the plane of section.' },
    references: [{ title: 'Duke University — Urinary System histology laboratory', url: 'https://histology.oit.duke.edu/NormalBody/Urinary/Urinary.html' }],
  },
  medulla: {
    objectives: ['Recognize parallel tubular organization.', 'Separate an epithelial tubule from a blood vessel.'],
    sections: [
      { title: 'Compare with the cortex', text: 'The medulla contains straight tubular segments, collecting ducts and accompanying vessels. Renal corpuscles belong to the cortex. Depending on section orientation, parallel medullary tubules may appear as longitudinal profiles or as many cross-sections.' },
      { title: 'Use lining and contents', text: 'Thin loop segments have a thin squamous lining, while thick segments have cuboidal epithelium. Collecting ducts tend to show more distinct cell outlines. A small vessel and a thin tubular segment can look similar in routine sections; visible red cells can help identify a vessel, but their absence is not proof of a tubule.' },
    ],
    takeaways: ['Parallel structures can be cut across or along their length.', 'Use the lining, contents and regional pattern together.'],
    recall: { question: 'Why can medullary tubules look circular in one image and elongated in another?', answer: 'A different plane of section can cut the same general arrangement transversely or longitudinally.' },
    references: [{ title: 'SIU School of Medicine — Renal medullary tubules', url: 'https://histology.siu.edu/crr/RN021b.htm' }, { title: 'University of Leeds — Tubules of the nephron', url: 'https://histology.leeds.ac.uk/home/urinary/tubules/' }],
  },
  identification: {
    objectives: ['State observations before a structure name.', 'Explain confidence and limitations in an identification.'],
    sections: [
      { title: 'Use an evidence checklist', text: 'First identify the overall region. Then describe the lining, lumen and arrangement of the candidate structure. Give at least two observations supporting your interpretation, and consider a plausible alternative. Hide the observation guide and repeat the exercise without relying on a label.' },
      { title: 'Connect structure with function', text: 'Glomerular capillaries provide filtrate, while downstream peritubular capillaries receive reabsorbed material. Vasa recta descend into and return from the medulla; their arrangement participates in preserving the medullary gradient. Keep the blood pathway distinct from the tubular-fluid pathway when explaining a section.' },
    ],
    takeaways: ['Observation → interpretation → alternative → confidence.', 'Blood flow and tubular-fluid flow are different pathways.'],
    recall: { question: 'What should accompany the name of a structure in an identification answer?', answer: 'Visible supporting features, an appropriate alternative if uncertain, and an explanation of what the image cannot establish.' },
    references: [{ title: 'SIU School of Medicine — Renal System Study Guide', url: 'https://histology.siu.edu/crr/rnguide.htm' }],
  },
};

export function getLessonDraft(unitId: string, sessionId: string): DraftSession | undefined {
  const namespaced = `${unitId}:${sessionId}`;
  if (Object.prototype.hasOwnProperty.call(lessonDrafts, namespaced)) {
    return lessonDrafts[namespaced];
  }
  return Object.prototype.hasOwnProperty.call(lessonDrafts, sessionId) ? lessonDrafts[sessionId] : undefined;
}
