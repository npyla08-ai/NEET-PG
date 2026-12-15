/** Prototype outlines only. No material in this file is approved medical teaching content. */
export type LearningSession = {
  id: string;
  heading: string;
  focus: string;
  detailedPlan: string[];
  revisionPrompts: string[];
  visualPlan: string;
};
export type LessonPrototype = {
  unitId: string;
  label: string;
  medium: 'anatomy' | 'histology';
  disclaimer: string;
  sessions: LearningSession[];
};
export const lessonPrototypes: Record<string, LessonPrototype> = {
  'ANAT-S02-C02-U04': {
    unitId: 'ANAT-S02-C02-U04',
    label: 'Brachial Plexus', medium: 'anatomy',
    disclaimer: 'Editorial lesson and schematic draft. Content and visual accuracy await qualified medical review. This is not complete examination coverage.',
    sessions: [
      { id:'foundations', heading:'Foundations: roots and trunks', focus:'Introduce orientation and naming before relationships.', detailedPlan:['Establish the anatomical orientation and regional context','Define roots and trunks with suitable primary references','Add reviewed figure labels and definitions'], revisionPrompts:['Recall the component names and their sequence','Identify roots and trunks in an approved diagram'], visualPlan:'Reviewed 3D or 2D orientation model with root and trunk highlighting' },
      { id:'relationships', heading:'Divisions, cords and relations', focus:'Use spatial comparison without compressing essential detail.', detailedPlan:['Explain division and cord organization','Describe clinically relevant neighboring structures','Link each relation to a verified visual label'], revisionPrompts:['Trace one pathway through the named divisions','Compare the named cords using a labeled diagram'], visualPlan:'Selectable structures with contextual highlighting and a 2D schematic fallback' },
      { id:'branches', heading:'Major branches and nerve tracing', focus:'Connect the branches to the anatomical pathways.', detailedPlan:['Prepare complete branch tables and relationships','Specify the clinically relevant pathways','Cross-check terminology against reviewed references'], revisionPrompts:['Practice identifying a pathway from start to terminal branch','Review high-yield anatomical associations after validation'], visualPlan:'Layer isolation and step-by-step branch tracing, subject to anatomical review' },
      { id:'clinical', heading:'Clinical anatomical integration', focus:'Apply foundational knowledge to reviewed clinical examples.', detailedPlan:['Develop clinically relevant case explanations','Validate assessment answers and rationales','Connect lesion localization to approved educational diagrams'], revisionPrompts:['Explain the anatomical basis of a reviewed example','Practice recall without relying on visual cues'], visualPlan:'Guided case overlay; no injury simulation until medically validated' }
    ]
  },
  'ANAT-S10-C05-U01': {
    unitId: 'ANAT-S10-C05-U01',
    label: 'Kidney Histology', medium: 'histology',
    disclaimer: 'Editorial lesson draft with public-domain microscopy photographs. Content and image identification await qualified medical review.',
    sessions: [
      { id:'orientation', heading:'Slide orientation', focus:'Introduce reliable observation before labeling structures.', detailedPlan:['Define slide magnification, orientation and image provenance','Prepare reviewed cortex-versus-medulla objectives','Record an approved slide and annotation source'], revisionPrompts:['Recall the checklist for approaching an unknown slide','List cues to seek in an approved low-power image'], visualPlan:'Licensed whole-slide overview with scale and orientation controls' },
      { id:'cortex', heading:'Kidney cortex', focus:'Learn structure identification with authentic photomicrographs.', detailedPlan:['Prepare complete cortical microanatomy descriptions','Attach approved high- and low-power slides','Verify annotated structures against specialist review'], revisionPrompts:['Identify features using a reviewed slide','Explain structure-function relationships after content validation'], visualPlan:'Pan/zoom with verified annotations and optional overlays' },
      { id:'medulla', heading:'Kidney medulla', focus:'Compare microscopic structure across regions.', detailedPlan:['Prepare medullary anatomy and function explanations','Add approved image examples and scale labels','Cross-reference the gross-anatomy canonical units'], revisionPrompts:['Compare reviewed cortex and medulla features','Use active recall after hiding annotations'], visualPlan:'Side-by-side licensed cortex/medulla slide comparison' },
      { id:'identification', heading:'Image identification practice', focus:'Use evidence-based image recognition after source review.', detailedPlan:['Draft annotated image-based identification tasks','Validate each answer and distractor','Record slide and image licensing provenance'], revisionPrompts:['Identify an unannotated structure in a verified image','Explain what evidence supports the choice'], visualPlan:'Annotation toggle and feedback after medically verified identification' }
    ]
  }
};
export function getLessonPrototype(unitId: string): LessonPrototype | undefined {
  return Object.prototype.hasOwnProperty.call(lessonPrototypes, unitId) ? lessonPrototypes[unitId] : undefined;
}
