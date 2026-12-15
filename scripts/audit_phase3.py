"""Validate content integrity and report editorial gaps; --release enforces full closure."""
import argparse, csv, hashlib, io, json, re
from datetime import date
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
APP_NAME='frontend' if (ROOT/'frontend').is_dir() else 'app'
APP_DIR=ROOT/APP_NAME
CHECKS={'accuracy','references','coverage','revisionConsistency','figures','competencyMapping'}
def resolve_path(rel_path: str) -> Path:
    candidate = ROOT / rel_path
    if candidate.exists():
        return candidate
    if rel_path.startswith('app/'):
        return APP_DIR / rel_path.removeprefix('app/')
    return candidate
def fingerprint(lesson, figures):
    return hashlib.sha256(json.dumps({'lesson':lesson,'figures':figures},sort_keys=True,ensure_ascii=False).encode()).hexdigest()
def valid_review(review, unit, version, digest):
    if not isinstance(review,dict): return False
    reviewer_id=review.get('reviewerId','')
    try: reviewed=date.fromisoformat(review.get('reviewedOn',''))
    except (ValueError,TypeError): return False
    checks=review.get('checks',{})
    return (review.get('unitId')==unit and review.get('version')==version and review.get('contentSha256')==digest and review.get('decision')=='approved' and isinstance(reviewer_id,str) and bool(reviewer_id.strip()) and review.get('credentialCheckConfirmedByOwner') is True and reviewed<=date.today() and isinstance(review.get('evidence'),str) and bool(review['evidence'].strip()) and isinstance(checks,dict) and all(checks.get(k) is True for k in CHECKS))
def audit():
    inventory=json.loads((APP_DIR/'src/data/anatomy-plan.json').read_text())
    drafts=json.loads((APP_DIR/'src/features/content/foundationLessons.json').read_text())
    foundation_count=len(drafts)
    drafts+=json.loads((APP_DIR/'src/features/content/upperLimbLessons.json').read_text())
    figures=json.loads((ROOT/'content/figure-register.json').read_text())
    baseline=json.loads((ROOT/'content/competency-baseline.json').read_text())
    reviews=json.loads((ROOT/'content/reviews.json').read_text())
    assert isinstance(reviews,list)
    known={u['id'] for u in inventory['units']}
    assert len({d['unitId'] for d in drafts})==len(drafts), 'Duplicate lesson IDs'
    assert len({f['id'] for f in figures})==len(figures), 'Duplicate figure IDs'
    for f in figures:
        assert resolve_path(f['path']).is_file(), 'Missing figure '+f['id']
        assert set(f['unitIds'])<=known
        assert all(f.get(k) for k in ('creator','rights','source','altText','medicalReview','limitations'))
        assert f['source'].startswith('https://')
    for d in drafts:
        assert d['unitId'] in known
        assert d['reviewStatus']=='draft' and d['reviewer'] is None, 'Approval belongs in versioned review records'
        assert d['references'] and all(r['url'].startswith('https://') and r['title'] for r in d['references'])
        assert d['sessions'] and len({s['id'] for s in d['sessions']})==len(d['sessions'])
        assert all(s['heading'] and s['objective'] and s['text'] for s in d['sessions'])
        assert all(p in known and p!=d['unitId'] for p in d['prerequisites'])
        assert set(d['candidateCompetencies'])<=set(baseline['checkedIds'])
        assert d['recall']['question'] and d['recall']['answer'] and d['takeaways']
    by_id={d['unitId']:d for d in drafts}
    pilot_ids={'ANAT-S02-C02-U04','ANAT-S10-C05-U01'}
    chapters={c['id']:c for c in inventory['chapters']}
    rows=[]
    for u in inventory['units']:
        d=by_id.get(u['id']); pilot=u['id'] in pilot_ids
        attached=[]
        for f in figures:
            if u['id'] in f['unitIds']:
                attached.append(dict(f,fileSha256=hashlib.sha256(resolve_path(f['path']).read_bytes()).hexdigest()))
        # Conservatively invalidate both pilot reviews if either shared pilot source changes.
        source=d if d else ({p:(ROOT/p).read_text() for p in [f'{APP_NAME}/src/features/learning/lessonDrafts.ts',f'{APP_NAME}/src/features/learning/prototypeLessons.ts',f'{APP_NAME}/src/features/learning/plexusGraph.ts',f'{APP_NAME}/src/features/learning/HistologyLab.tsx']} if pilot else None)
        digest=fingerprint(source,attached) if source else ''
        version=d['version'] if d else '0.2.0' if pilot else ''
        gaps=d['coverageGaps'] if d else ['Expand pilot content and validate figures and competency mapping.'] if pilot else ['Author lesson, revision material, references and mapping.']
        evidence=any(valid_review(r,u['id'],version,digest) for r in reviews)
        approved=bool(source and evidence and not gaps and all(f['medicalReview']=='approved' for f in attached))
        rows.append(dict(unitId=u['id'],title=u['title'],sectionId=chapters[u['chapterId']]['sectionId'],status='approved' if approved else 'draft' if source else 'not-drafted',version=version,contentSha256=digest,reviewEvidenceValid=evidence,candidateCompetencies=d['candidateCompetencies'] if d else [],coverageGaps=gaps,figureIds=[f['id'] for f in attached]))
    mapped={c for row in rows for c in row['candidateCompetencies']}
    summary=dict(plannedUnits=len(rows),draftUnits=sum(r['status']=='draft' for r in rows),approvedUnits=sum(r['status']=='approved' for r in rows),notDraftedUnits=sum(r['status']=='not-drafted' for r in rows),foundationDrafts=foundation_count,foundationSessions=sum(len(d['sessions']) for d in drafts[:foundation_count]),upperLimbDrafts=len(drafts)-foundation_count,upperLimbSessions=sum(len(d['sessions']) for d in drafts[foundation_count:]),expectedCompetencies=baseline['expectedTotal'],individuallyCheckedCompetencyIds=len(baseline['checkedIds']),candidateLinkedCompetencyIds=len(mapped),competenciesNotIndividuallyInventoried=baseline['expectedTotal']-len(baseline['checkedIds']),fullCompetencyAuditComplete=False,phase3Complete=False)
    summary['fullCompetencyAuditComplete'] = bool(baseline['fullyInventoried'] and len(set(baseline['checkedIds'])) == baseline['expectedTotal'] and set(baseline['checkedIds']) <= {c for row in rows if row['status']=='approved' for c in row['candidateCompetencies']})
    summary['phase3Complete'] = summary['approvedUnits'] == len(rows) and summary['fullCompetencyAuditComplete']
    return dict(summary=summary,units=rows,sourceBaseline=baseline)
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');parser.add_argument('--release',action='store_true');args=parser.parse_args()
    result=audit();target=APP_DIR/'src/features/content/contentAudit.json'
    serialized=json.dumps(result,indent=2,ensure_ascii=False)+'\n'
    if args.check:
        assert target.read_text()==serialized, 'Audit is stale: run python3 scripts/audit_phase3.py'
    else:
        target.write_text(serialized)
        stream=io.StringIO(); writer=csv.writer(stream);writer.writerow(['unitId','title','sectionId','status','version','contentSha256','candidateCompetencies','coverageGaps'])
        for r in result['units']: writer.writerow([r[k] if not isinstance(r[k],list) else '; '.join(r[k]) for k in ['unitId','title','sectionId','status','version','contentSha256','candidateCompetencies','coverageGaps']])
        (ROOT/'content/anatomy-coverage.csv').write_text(stream.getvalue())
    print(json.dumps(result['summary'],indent=2))
    print('PASS: content integrity and explicit gap inventory. This is not medical approval.')
    if args.release and not result['summary']['phase3Complete']:
        print('RELEASE BLOCKED: full reviewed Anatomy content and a complete competency audit are not available.')
        raise SystemExit(2)
if __name__=='__main__': main()
