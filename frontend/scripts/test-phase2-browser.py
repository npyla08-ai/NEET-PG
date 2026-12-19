"""Phase 2 browser QA. Fresh profiles and synthetic Gemini fixtures; no API spend."""
import json
import os
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect
BASE = os.environ.get('PG_FRONTEND_URL', 'http://127.0.0.1:5174').rstrip('/')
ROOT = Path(__file__).resolve().parents[2]
QA = ROOT / 'Project_Logs' / 'qa'
BP = 'ANAT-S02-C02-U04'
KIDNEY = 'ANAT-S10-C05-U01'
checks = []

def passed(name):
    checks.append(name)
    print('PASS:', name, flush=True)

def setup(context):
    context.route('**/api/practice/status', lambda route: route.fulfill(json={'configured': True, 'model': 'test-fixture'}))
    def generate(route):
        data = route.request.post_data_json
        meta = dict(subject=data['subject'], module=data['module'], difficulty=data['difficulty'], generatedAt='2026-11-19T00:00:00Z', model='test-fixture', reviewStatus='ai-unreviewed')
        items = []
        if data['kind'] == 'mcqs':
            kinds = [kind for kind, count in data['mix'].items() for _ in range(count)]
            for i, kind in enumerate(kinds):
                items.append(dict(meta, id=str(uuid4()), type=kind, question=f'TEST FIXTURE: select option B, item {i+1}', options=['Fixture A', 'Fixture B', 'Fixture C', 'Fixture D'], answerIndex=1, explanation='TEST FIXTURE: B is correct; this checks interaction, not medical accuracy.'))
        else:
            for i in range(data['count']):
                items.append(dict(meta, id=str(uuid4()), front=f'TEST FIXTURE: recall prompt {i+1}', back='TEST FIXTURE answer. ' * (45 if i == 0 else 2)))
        route.fulfill(json={'items': items})
    context.route('**/api/practice/generate', generate)

def no_overflow(page):
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 2'), 'Horizontal page overflow'

def run():
    QA.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1440, 'height': 1000})
        setup(context)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(f'{BASE}/#/study/{BP}')
        expect(page.get_by_role('heading', name='Brachial Plexus', exact=True)).to_be_visible()
        expect(page.get_by_text('Start with mixed spinal nerves', exact=True)).to_be_visible()
        page.get_by_role('button', name='Session 2 Divisions, cords and relations').click()
        page.get_by_role('button', name='Quick Revision', exact=True).click()
        page.reload()
        expect(page.get_by_role('button', name='Quick Revision', exact=True)).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('.session-button[aria-current=step]')).to_contain_text('Session 2')
        passed('Lesson session and mode persist after reload')
        old_url = page.url
        page.locator('.skip-link').focus(); page.keyboard.press('Enter')
        assert page.url == old_url
        expect(page.locator('#main')).to_be_focused()
        passed('Skip link moves focus without resetting the route')
        page.get_by_label('Explore a session independently').select_option('foundations')
        page.get_by_role('button', name='Next session', exact=True).click()
        expect(page.locator('.lab-sync-controls')).to_contain_text('Foundations: roots and trunks')
        page.get_by_role('button', name='Follow lesson', exact=True).click()
        expect(page.locator('.lab-sync-controls')).to_contain_text('Major branches and nerve tracing')
        passed('Manual lab focus and follow-lesson synchronization')
        page.get_by_role('button', name='Use illustrative 3D view').click()
        page.get_by_role('slider', name='Rotate schematic').fill('35')
        page.get_by_label('Trace upstream from').select_option('median')
        page.get_by_text('Accessible connection list', exact=True).click()
        expect(page.get_by_text('Lateral cord to Median', exact=True)).to_be_visible()
        expect(page.get_by_text('Medial cord to Median', exact=True)).to_be_visible()
        passed('Schematic rotation, tracing and accessible connection list')
        page.get_by_role('button', name='Practice MCQs', exact=True).click()
        expect(page.get_by_label('Module or topic (optional)')).to_have_value('Brachial Plexus')
        page.get_by_label('Number of questions').fill('2')
        page.get_by_role('button', name='Generate MCQs', exact=True).click()
        options = page.locator('.mcq-option')
        expect(options).to_have_count(8)
        options.nth(0).click()
        expect(options.nth(0)).to_have_class('answer-option mcq-option answer-incorrect')
        expect(options.nth(1)).to_have_class('answer-option mcq-option answer-correct')
        options.nth(5).click()
        expect(page.get_by_text('1 correct / 2 answered · 0 remaining', exact=True)).to_be_visible()
        expect(options.nth(0)).to_be_disabled()
        page.screenshot(path=str(QA/'mcq-desktop.png'), full_page=True, animations="disabled")
        passed('Topic-prefilled MCQs, red/green immediate feedback, single scoring')
        page.get_by_role('button', name='Back to lesson', exact=True).click()
        expect(page.locator('.session-button[aria-current=step]')).to_contain_text('Session 3')
        passed('Returning from practice restores reading position')
        page.get_by_role('button', name='Restart this lesson', exact=True).click()
        expect(page.locator('.session-button[aria-current=step]')).to_contain_text('Session 1')
        expect(page.get_by_role('button', name='Detailed Study', exact=True)).to_have_attribute('aria-pressed', 'true')
        passed('Lesson restart resets reading mode and session')
        page.get_by_role('button', name='Practice flashcards', exact=True).click()
        page.get_by_label('Number of flashcards').fill('2')
        page.get_by_role('button', name='Generate cards', exact=True).click()
        card = page.locator('.flip-card').first
        flip = card.locator('.flashcard-flip')
        flip.focus(); page.keyboard.press('Enter')
        expect(flip).to_have_attribute('aria-pressed', 'true')
        card.locator('.flashcard-heart').click()
        expect(card.locator('.flashcard-heart')).to_have_attribute('aria-pressed', 'true')
        expect(flip).to_have_attribute('aria-pressed', 'true')
        page.reload()
        page.get_by_role('button', name='My wishlist (1)', exact=True).click()
        expect(page.locator('.flip-card')).to_have_count(1)
        page.locator('.flashcard-heart').click()
        expect(page.locator('.flip-card')).to_have_count(0)
        passed('Keyboard flip, independent heart, wishlist persistence and removal')
        page.goto(f'{BASE}/#/study/{KIDNEY}')
        images = page.locator('.slide-viewport img')
        expect(images).to_have_count(2)
        for img in images.all():
            img.scroll_into_view_if_needed()
            expect(img).to_be_visible()
            page.wait_for_function('(img) => img.complete && img.naturalWidth > 0', arg=img.element_handle())
        page.get_by_role('slider', name='Human kidney cortex zoom').fill('2')
        assert '200%' in images.first.get_attribute('style')
        page.get_by_role('button', name='Hide observation guide', exact=True).click()
        expect(page.locator('.observation-guide')).to_have_count(0)
        page.screenshot(path=str(QA/'histology-desktop.png'), full_page=True, animations="disabled")
        passed('Two local microscopy assets load, zoom works, guide hides')
        page.goto(f'{BASE}/#/anatomy')
        expect(page.get_by_role('heading', name='Explore Anatomy')).to_be_visible()
        expect(page.get_by_text('Offline catalog active', exact=False)).to_have_count(0)
        expect(page.get_by_text('Database connected', exact=False)).to_have_count(0)
        passed('Real Vite proxy and live backend catalog integration')
        context.route('**/api/catalog', lambda route: route.abort())
        page.reload()
        expect(page.get_by_text('Offline catalog active', exact=False)).to_be_visible()
        passed('Catalog fallback after API failure')
        # Each device uses a new profile; provider calls remain synthetic.
        for width, height in [(390,844), (768,1024), (820,1180), (1024,768)]:
            device = browser.new_context(viewport={'width':width,'height':height}, has_touch=True, is_mobile=True)
            setup(device); tab = device.new_page()
            tab.goto(f'{BASE}/#/flashcards')
            tab.get_by_label('Number of flashcards').fill('1')
            tab.get_by_role('button', name='Generate cards', exact=True).tap()
            f = tab.locator('.flashcard-flip'); expect(f).to_be_visible(); f.tap()
            expect(f).to_have_attribute('aria-pressed', 'true')
            heart = tab.locator('.flashcard-heart'); heart.tap()
            expect(heart).to_have_attribute('aria-pressed', 'true')
            assert heart.bounding_box()['width'] >= 44
            no_overflow(tab)
            tab.screenshot(path=str(QA/f'flashcard-{width}.png'), full_page=True, animations="disabled")
            tab.goto(f'{BASE}/#/study/{BP}'); expect(tab.locator('.plexus-canvas')).to_be_visible(); no_overflow(tab)
            tab.screenshot(path=str(QA/f'lesson-{width}.png'), full_page=True, animations="disabled")
            device.close(); passed(f'Touch and layout checks at {width}×{height}')
        page.goto(f'{BASE}/#/flashcards')
        page.get_by_label('Number of flashcards').fill('1')
        page.get_by_role('button', name='Generate cards', exact=True).click()
        page.emulate_media(reduced_motion='reduce')
        page.locator('.flashcard-flip').click()
        expect(page.locator('.flashcard-flip')).to_have_attribute('aria-pressed', 'true')
        assert page.locator('.flashcard-rotor').evaluate('(el) => getComputedStyle(el).transitionDuration') == '0s'
        page.get_by_role('button', name='☾ Dark', exact=True).click()
        expect(page.locator('html')).to_have_attribute('data-theme', 'dark')
        page.screenshot(path=str(QA/'flashcard-dark.png'), full_page=True, animations='disabled')
        passed('Reduced-motion reveal and dark theme')
        page.route('**/api/practice/generate', lambda route: route.fulfill(status=429, json={'error':'Quota test fixture: try again later.'}))
        page.get_by_role('button', name='Generate cards', exact=True).click()
        expect(page.get_by_role('alert')).to_contain_text('Quota test fixture')
        expect(page.get_by_role('button', name='Generate cards', exact=True)).to_be_enabled()
        passed('Generation error feedback and enabled retry control')
        context.close()
        assert not errors, errors
        browser.close()
        passed('No uncaught JavaScript errors during desktop workflows')
    (QA/'phase2-browser-results.json').write_text(json.dumps({'base':BASE,'checks':checks,'provider':'synthetic browser fixtures; catalog live','engine':'Chromium','physicalDevicesTested':False}, indent=2))
    print(f'PASS: {len(checks)} Phase 2 browser check groups')

if __name__ == '__main__': run()
