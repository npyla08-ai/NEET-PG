"""Browser regression for Session 1 (run against local built preview)."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('PG_PREVIEW_URL', 'http://127.0.0.1:4173')
ROOT = Path(__file__).resolve().parents[1]
stations = json.loads((ROOT / 'src/features/content/radiographyCTSpotters.json').read_text())
url = BASE + '/#/study/ANAT-S01-C07-U01'
AUTH = {'hasEntered': True, 'isGuest': False, 'storageMode': 'browser',
        'user': {'id': 'radiography-regression', 'email': 'radiography-test@example.invalid',
                 'name': 'Test Student', 'role': 'student', 'title': 'Student'}}
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), headless=True, args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1050}, reduced_motion='reduce')
    context.add_init_script(f"localStorage.setItem('pg-notebook:auth-session:v1', {json.dumps(json.dumps(AUTH))})")
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    lab = page.locator('.radiography-ct-lab')
    expect(lab).to_be_visible(timeout=15000)
    expect(lab.get_by_role('tab')).to_have_count(10)
    expect(lab.locator('.sp-zoom-value')).to_have_text('1.0×')
    # Exercise all 8 image views; check real displayed URLs and loaded dimensions.
    for station in stations:
        lab.get_by_role('tab', name=station['title'], exact=True).click()
        expect(lab.locator('.sp-zoom-value')).to_have_text('1.0×')
        img = lab.locator('img')
        expect(img).to_be_visible()
        img.evaluate("(img) => img.decode()")
        assert img.evaluate('(img) => img.naturalWidth === 1920 && img.naturalHeight === 1080')
        for target in station['targets']:
            lab.get_by_role('button', name=target['pin'] + ' · ' + target['options'][target['correct']], exact=True).click()
            expect(lab.locator('.sp-explain strong')).to_have_text(target['pin'] + ' · ' + target['options'][target['correct']])
        lab.get_by_role('button', name='Focus: Off', exact=True).click()
        expect(lab.locator('.sp-zoom-value')).to_have_text('1.3×')
        expect(lab.locator('svg.nx-svg-overlay')).to_have_count(0)
    print('PASS: all eight image tours and 29 landmark selections; zoom resets and labels hide.')
    # Verify both videos actually load, play, seek, expose phase labels and feedback.
    for title, phase, answer in [
        ('PA vs AP mechanism · Video', 'AP · anterior to posterior', 1),
        ('CT scan & axial viewing · Video', 'Read the axial slice', 2),
    ]:
        lab.get_by_role('tab', name=title, exact=True).click()
        expect(lab.locator('.sp-zoom-value')).to_have_text('1.0×')
        video = lab.locator('video')
        page.wait_for_function("document.querySelector('.radiography-ct-lab video').readyState >= 2")
        assert abs(video.evaluate('v => v.duration') - 8) < .1
        lab.get_by_role('button', name='Play', exact=True).click()
        page.wait_for_function("document.querySelector('.radiography-ct-lab video').currentTime > .15")
        lab.get_by_role('button', name='Pause', exact=True).click()
        lab.get_by_role('button', name=phase, exact=True).click()
        expect(lab.locator('.sp-explain strong')).to_have_text(phase)
        lab.locator('.sp-quiz-choices button').nth(answer).click()
        expect(lab.locator('.sp-quiz-feedback')).to_contain_text('Correct.')
        lab.get_by_role('button', name='Focus: Off', exact=True).click()
        expect(lab.locator('svg.nx-svg-overlay')).to_have_count(0)
    print('PASS: both 8-second videos load and play; timeline phases, focus and quizzes work.')
    if os.environ.get('PG_SCREENSHOT_DIR'):
        lab.screenshot(path=os.path.join(os.environ['PG_SCREENSHOT_DIR'], 'video_lab.png'))
    lab.get_by_role('button', name='Practise Session 1 visual spotters').click()
    spot = page.get_by_role('region', name='Radiography and CT visual spotters')
    expect(spot).to_be_visible()
    expect(spot.get_by_role('tab')).to_have_count(8)
    for index, station in enumerate(stations):
        spot.get_by_role('tab', name=f'{index+1} · {station["title"]}', exact=True).click()
        expect(spot.locator('.u01-atlas-canvas')).to_have_attribute('style', __import__('re').compile(r'scale\(1\)'))
        spot.locator('img').evaluate('(img) => img.decode()')
        expect(spot.locator('.spotter-pin-dot')).to_have_count(len(station['targets']))
        for target in station['targets']:
            spot.get_by_role('button', name=f'Identify structure at pin {target["pin"]}', exact=True).click()
            expect(spot.locator('.embedded-spotter-detail h3')).to_have_text(target['ask'])
            spot.locator('.sp-quiz-choices button').nth(target['correct']).click()
            expect(spot.locator('.u01-answer-box')).to_contain_text('Correct.')
            expect(spot.locator('.sp-quiz-choices button').nth(target['correct'])).to_have_class('correct')
        spot.get_by_role('button', name='Zoom in', exact=True).click()
        expect(spot.locator('.u01-atlas-canvas')).to_have_attribute('style', __import__('re').compile(r'scale\(1.2\)'))
    expect(spot.get_by_role('status')).to_have_text('29/29 answered · 29 correct')
    if os.environ.get('PG_SCREENSHOT_DIR'):
        spot.screenshot(path=os.path.join(os.environ['PG_SCREENSHOT_DIR'], 'spotter_lab.png'))
    page.reload()
    expect(spot.get_by_role('status')).to_have_text('29/29 answered · 29 correct')
    spot.get_by_role('button', name='Reset answers').click()
    expect(spot.get_by_role('status')).to_have_text('0/29 answered · 0 correct')
    # Check wrong-option feedback and existing session 2 remains available.
    spot.locator('.sp-quiz-choices button').nth(0).click()
    expect(spot.locator('.u01-answer-box')).to_contain_text('Review answer.')
    page.get_by_role('navigation', name='Lesson sessions').get_by_role('button').filter(has_text='Session 2').click()
    expect(spot).to_have_count(0)
    page.get_by_role('navigation', name='Lesson sessions').get_by_role('button').filter(has_text='Session 1').click()
    expect(spot).to_be_visible()
    print('PASS: all 29 OSPE pins, correct/wrong feedback, zoom, persistence, reset and session navigation.')
    # Guest restriction remains unchanged.
    guest = browser.new_context()
    guest.add_init_script("localStorage.setItem('pg-notebook:auth-session:v1', JSON.stringify({hasEntered:true,isGuest:true,user:null,storageMode:'guest'}))")
    gp = guest.new_page(); gp.goto(url)
    expect(gp.locator('.radiography-ct-lab')).to_be_visible()
    gp.locator('.radiography-ct-lab').get_by_role('button', name='Practise Session 1 visual spotters').click()
    expect(gp.get_by_role('region', name='Visual Spotters locked')).to_be_visible()
    guest.close()
    assert not errors, errors
    print('PASS: guest lock remains in place; no uncaught page errors.')
    # Mobile view: ensure responsive stage and session navigation.
    mobile = browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    mobile.add_init_script(f"localStorage.setItem('pg-notebook:auth-session:v1', {json.dumps(json.dumps(AUTH))})")
    mp=mobile.new_page();mp.goto(url)
    ml=mp.locator('.radiography-ct-lab');expect(ml).to_be_visible()
    assert ml.evaluate('e => e.getBoundingClientRect().width') <= 390
    ml.get_by_role('button', name='Practise Session 1 visual spotters').click()
    expect(mp.get_by_role('region',name='Radiography and CT visual spotters')).to_be_visible()
    if os.environ.get('PG_SCREENSHOT_DIR'):
        mp.get_by_role('region',name='Radiography and CT visual spotters').screenshot(path=os.path.join(os.environ['PG_SCREENSHOT_DIR'],'mobile_spotter.png'))
    print('PASS: mobile lab and OSPE navigation.')
    browser.close()
