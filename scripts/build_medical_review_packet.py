"""Assemble existing unapproved content for a real reviewer; creates no approvals."""
from pathlib import Path
import csv, html, io, json
ROOT=Path(__file__).resolve().parents[1]
APP_DIR=ROOT/('frontend' if (ROOT/'frontend').is_dir() else 'app')
DEST=ROOT.parent/'phase3 report';DEST.mkdir(exist_ok=True)
e=lambda value:html.escape(str(value))
foundations=json.loads((APP_DIR/'src/features/content/foundationLessons.json').read_text())
foundations+=json.loads((APP_DIR/'src/features/content/upperLimbLessons.json').read_text())
pilots=json.loads((ROOT/'content/review-packet/pilot-drafts.json').read_text())
audit=json.loads((APP_DIR/'src/features/content/contentAudit.json').read_text())
records={r['unitId']:r for r in audit['units']}
figures=json.loads((ROOT/'content/figure-register.json').read_text())
parts=[]
def refs(items):
 return '<h3>References</h3><ul>'+''.join(f'<li><a href="{e(r["url"])}">{e(r["title"])}</a><br><small>{e(r["url"])}</small></li>' for r in items)+'</ul>'
for lesson in foundations+pilots:
 record=records[lesson['unitId']]
 section=f'<article id="{e(lesson["unitId"])}"><p class="eyebrow">UNAPPROVED EDITORIAL DRAFT</p><h2>{e(lesson["title"])}</h2><p>{e(lesson["unitId"])} · Version {e(lesson["version"])}</p><p class="hash">Content/figure SHA256: {e(record["contentSha256"])}</p>'
 for s in lesson['sessions']:
  section+='<section><h3>'+e(s['heading'])+'</h3>'
  if 'text' in s:
   section+='<p><strong>Objective:</strong> '+e(s['objective'])+'</p><p>'+e(s['text'])+'</p>'
  else:
   section+='<ul>'+''.join('<li>'+e(o)+'</li>' for o in s['objectives'])+'</ul>'
   for para in s['sections']:section+='<h4>'+e(para['title'])+'</h4><p>'+e(para['text'])+'</p>'
   section+='<h4>Revision</h4><ul>'+''.join('<li>'+e(t)+'</li>' for t in s['takeaways'])+'</ul><p><strong>Recall:</strong> '+e(s['recall']['question'])+'</p><p><strong>Explanation:</strong> '+e(s['recall']['answer'])+'</p>'+refs(s['references'])
  section+='</section>'
 if 'recall' in lesson:
  section+='<h3>Revision</h3><ul>'+''.join('<li>'+e(t)+'</li>' for t in lesson['takeaways'])+'</ul><p><strong>Recall:</strong> '+e(lesson['recall']['question'])+'</p><p><strong>Explanation:</strong> '+e(lesson['recall']['answer'])+'</p>'+refs(lesson['references'])
 section+='<h3>Known gaps to resolve</h3><ul>'+''.join('<li>'+e(g)+'</li>' for g in record['coverageGaps'])+'</ul>'
 section+='<p><strong>Candidate competencies:</strong> '+e(', '.join(record['candidateCompetencies']) or 'Not mapped')+' — completeness is not verified.</p>'
 attached=[f for f in figures if lesson['unitId'] in f['unitIds']]
 section+='<h3>Figure review</h3>'
 for f in attached:section+='<p>'+e(f['id'])+' · '+e(f['kind'])+' · Review: '+e(f['medicalReview'])+'<br>Project file: <code>'+e(f['path'])+'</code><br>Limitations: '+e('; '.join(f['limitations']))+'</p>'
 if not attached:section+='<p>No figure is attached. Reviewer must determine whether figures are required for adequate coverage.</p>'
 section+='<h3>Reviewer findings — not yet supplied</h3><p>Accuracy · completeness · references · revision consistency · figures · competency mapping</p><div class="review-space">Corrections / missing concepts / evidence: ____________________________________<br><br>Anonymous review reference: ________________________________<br><br>Decision and date: _______________________________________________________</div></article>'
 parts.append(section)
style='''*{box-sizing:border-box}body{margin:0;background:#edf4f6;color:#193448;font:16px/1.7 system-ui,sans-serif;overflow-wrap:anywhere}header{padding:36px max(22px,calc((100vw - 1000px)/2));background:#102b40;color:white}main{max-width:1060px;margin:auto;padding:24px}article,nav,.notice{background:white;padding:28px;margin:20px 0;border:1px solid #d6e3e9;border-radius:12px}h1{line-height:1.25}h2{line-height:1.4}h3{margin-top:26px}.eyebrow{color:#08787d;font-size:13px;font-weight:bold}.hash,small{font-size:12px}a{color:#086e77}.review-space{border:1px dashed #678495;padding:20px}nav li{margin:8px 0}@media(max-width:600px){main{padding:10px}article,nav,.notice{padding:18px}}@media print{body{background:white;color:black}header{background:white;color:black;padding:0}main{max-width:none;padding:0}nav{display:none}article{break-before:page;border:0;padding:0}a{color:black}h2,h3,h4{break-after:avoid}.review-space{min-height:130px}@page{margin:18mm}}'''
intro='<header><h1>Anatomy medical review packet</h1><p>28 unapproved drafts · 64 sessions · No medical sign-off recorded</p><p>This packet assembles the existing work. It does not represent full Anatomy coverage or a completed Phase 3.</p></header>'
intro += '<p style="padding:16px 24px">Medical review is handled privately. This packet stores no reviewer identity or profile.</p>'
nav='<nav aria-label="Draft lessons"><h2>Available drafts</h2><ol>'+''.join(f'<li><a href="#{e(l["unitId"])}">{e(l["title"])}</a></li>' for l in foundations+pilots)+'</ol></nav>'
notice='<div class="notice"><h2>Instructions for the reviewer</h2><p>Evaluate each exact version and its referenced sources. Record corrections and omissions before making an approval decision. Interactive figures must also be inspected in the local app; source paths and known limitations are listed below. The current drafts are short introductions, not complete textbook chapters.</p><p>Return written findings and evidence to the project owner. The owner records verified reviews using content/review-template.json and regenerates the audit. Neither a blank form nor a passing software test counts as medical approval.</p></div>'
(DEST/'Medical_Review_Packet.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Anatomy Medical Review Packet — Unapproved Drafts</title><style>'+style+'</style>'+intro+'<main>'+notice+nav+''.join(parts)+'</main></html>')
stream=io.StringIO();writer=csv.writer(stream);writer.writerow(['Unit ID','Title','Version','Content SHA256','Reviewer','Decision','Review evidence','Open gaps'])
for l in foundations+pilots:
 r=records[l['unitId']];writer.writerow([l['unitId'],l['title'],l['version'],r['contentSha256'],'Private reviewer','pending','','; '.join(r['coverageGaps'])])
(DEST/'Review_Assignments.csv').write_text(stream.getvalue())
assert len(parts)==28
print('Created 28-draft/64-session review packet and 28 pending assignment rows. No approvals added.')
