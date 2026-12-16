// Run with node test-office.cjs after installing playwright and Chromium.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function check(browser) {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const click = (action) => page.locator(`[data-do="${action}"]:visible`).first().click();
    const coins = () => page.locator('#coins').innerText();
    await page.goto(pathToFileURL(__dirname + '/desk.html').href + '?demo=office');
    assert.equal(await page.locator('.card').count(), 5);
    for (const width of [320, 390, 768, 1100, 1440]) {
        await page.setViewportSize({ width, height: 850 });
        assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    }
    await page.keyboard.press('Control+k');
    const actions = await page
        .locator('#results button')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.do));
    assert.equal(actions.length, 15);
    await click('close');
    for (const action of actions) {
        await click('search');
        await click(action);
        if (await page.locator('[data-do^="approve:"]').count()) {
            await click(action.replace('task:', 'approve:'));
        }
        assert.ok(await page.locator('#answer').isVisible(), action);
        await click('close');
    }
    const before = await coins();
    await page.fill('#prompt', 'برام مرخصی ثبت کن');
    await page.press('#prompt', 'Enter');
    await click('cancel:hr.submit_leave_to_abpm');
    assert.equal(before, await coins());
    await page.reload();
    assert.equal(await page.locator('#rows .cancel').count(), 1);
    await click('history');
    await page.selectOption('.query', 'hr');
    assert.equal(await page.locator('#past button').count(), 5);
    await click('close');
    await page.setViewportSize({ width: 390, height: 844 });
    await click('menu');
    await click('agent:hr');
    await click('task:food.propose_reserve');
    await click('approve:food.propose_reserve');
    assert.notEqual(before, await coins());
    await click('close');
    await click('store');
    await click('offer:cafe-breakfast');
    await click('redeem:cafe-breakfast');
    assert.match(await page.locator('dialog').innerText(), /ORG-/);
    await click('close');
    await page.fill('#prompt', 'نامشخص');
    await page.press('#prompt', 'Enter');
    assert.equal(await page.locator('#results button').count(), 0);
    assert.deepEqual(errors, []);
    console.log('15 tasks, approvals, cancellation, history, rewards, mobile navigation and layout passed');
}
async function checkRoom(browser) {
    const page = await browser.newPage({ viewport: { width: 1180, height: 760 }, reducedMotion: 'reduce' });
    const errors = [];
    page.setDefaultTimeout(30000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('requestfailed', (request) => errors.push(request.url()));
    await page.goto(pathToFileURL(__dirname + '/index.html').href + '?demo=office');
    await page.waitForFunction(() => document.querySelector('.node-overlay')?.style.left);
    assert.equal(await page.locator('.node-overlay:visible').count(), 5);
    // Pick the 3D HR desk through the canvas, independently of its HTML label.
    await page.mouse.click(242, 401);
    await page.waitForSelector('#workspace-drawer:not([inert])');
    assert.match(await page.innerText('#ws-title'), /منابع انسانی/);
    await page.fill('#ws-chat-input', 'درخواست مرخصی');
    await page.press('#ws-chat-input', 'Enter');
    await page.waitForSelector('#hitl-dialog[open]');
    assert.match(await page.innerText('#hitl-title'), /مرخصی/);
    await page.click('[value=reject]');
    await page.waitForFunction(() => document.querySelector('#ws-messages').innerText.includes('لغو شد'));
    await page.click('#btn-close-drawer');
    await page.click('#zoom-in');
    await page.click('#fit');
    const request = page.getByRole('textbox', { name: 'درخواست شما' });
    const palette = page.getByRole('searchbox');
    const closeAgent = () => page.getByRole('button', { name: 'بستن پنل دستیار' }).click();
    await page.getByRole('button', { name: 'همه خدمات' }).click();
    assert.equal(await page.locator('#palette-results [data-service]').count(), 15);
    await palette.fill('ناشناخته');
    assert.equal(await page.locator('#palette-results [data-service]').count(), 0);
    await page.getByText('نمایش همه خدمات').click();
    await palette.fill('مساعده');
    await palette.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.getByText('برآورد سقف مساعده پرسنلی').waitFor();
    await closeAgent();

    await request.fill('مرخصی و رزرو غذا');
    await request.press('Enter');
    assert.equal(await page.locator('#palette-results [data-service]').count(), 2);
    await page.keyboard.press('Escape');
    await palette.waitFor({ state: 'hidden' });
    assert.equal(await request.inputValue(), 'مرخصی و رزرو غذا');
    await request.fill('گزارش بودجه');
    await page.locator('.node-overlay.destination[data-agent=didehban]').waitFor();
    assert.match(await page.innerText('#route'), /دیده‌بان/);
    await request.press('Enter');
    await page.getByText('مصرف بودجه واحدها (درصد تحقق)').waitFor();
    await closeAgent();
    await page.getByRole('button', { name: 'رزرو غذا' }).click();
    await page.locator('#hitl-dialog[open]').waitFor();
    await page.keyboard.press('Control+k');
    assert.equal(await palette.isVisible(), false);
    await page.getByRole('button', { name: 'تأیید درخواست' }).click();
    await page.locator('#ws-messages').getByText(/رزرو ۳ وعده/).waitFor();
    await closeAgent();

    await page.reload();
    await page.getByRole('button', { name: 'فعالیت‌ها' }).click();
    assert.equal(await page.locator('#activities details').count(), 4);
    assert.equal(await page.locator('#activities .cancelled').count(), 1);
    await page.locator('summary').filter({ hasText: 'بودجه' }).click();
    await page.locator('#activities').getByText('مصرف بودجه واحدها (درصد تحقق)').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'داشبورد' }).click();
    await page.locator('#bento-grid button').filter({ hasText: 'خلاصه کارتابل' }).click();
    await page.locator('#ws-messages').getByText('تکمیل شد').waitFor();
    await closeAgent();
    await page.getByRole('button', { name: 'گزینه‌های بیشتر' }).click();
    await page.locator('#btn-toggle-quests').click();
    await page.locator('#quests-panel').waitFor();
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'دستیارها' }).click();
    await page.click('[data-sys=pargar]');
    assert.match(await page.innerText('#ws-title'), /پرگار/);
    await page.click('#btn-close-drawer');
    await page.getByRole('button', { name: 'ثبت مرخصی', exact: true }).click();
    await page.locator('#hitl-dialog[open]').waitFor();
    await page.getByRole('button', { name: 'انصراف', exact: true }).click();
    await page.locator('#ws-messages').getByText('لغو شد', { exact: true }).waitFor();
    await closeAgent();
    await page.click('a[href="desk.html?demo=office"]');
    await page.waitForSelector('.card');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('3D picking, service search, routing, history, dashboard, approvals, mobile and 2D navigation passed');
}

async function checkPrograms(browser) {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', timezoneId: 'UTC',
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date('2026-12-13T08:00:00Z'));
    await page.goto(pathToFileURL(__dirname + '/index.html').href + '?demo=office');
    await page.click('#btn-plans');
    await page.fill('[name=title]', 'جلسه');
    await page.fill('[name=time]', '08:30');
    await page.click('#schedule-form .primary');
    await page.getByRole('button', { name: 'ویرایش جلسه' }).click();
    await page.fill('[name=title]', 'جلسه صبح');
    await page.click('#schedule-form .primary');
    const toggle = page.getByRole('switch', { name: 'جلسه صبح' });
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-checked'), 'false');
    await toggle.click();
    await page.click('#rule-tab');
    await page.selectOption('[name=source]', 'didehban.run_sql_report');
    await page.selectOption('[name=target]', 'food.propose_reserve');
    await page.click('#schedule-form .primary');
    await page.locator('.plan-row').waitFor();
    await page.clock.setFixedTime(new Date('2026-12-13T09:00:00Z'));
    await page.reload();
    await page.locator('#plan-notice').getByText('جلسه صبح').waitFor();
    await page.click('#dismiss-note');
    await page.click('[data-task="didehban.run_sql_report"]');
    await page.locator('#follow-up').waitFor();
    assert.equal(await page.locator('#hitl-dialog').isVisible(), false);
    await page.click('#follow-up');
    await page.locator('#hitl-dialog[open]').waitFor();
    await page.click('[value=reject]');
    await page.locator('#ws-messages').getByText('لغو شد', { exact: true }).waitFor();
    await page.click('#btn-close-drawer');

    await page.setViewportSize({ width: 320, height: 780 });
    assert.ok(await page.locator('.office-header').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await page.click('#more');
    await page.click('#btn-build');
    await page.fill('[name=officeName]', 'واحد اداری');
    await page.locator('#tool-picker input').first().check();
    await page.locator('#desk-picker button').nth(2).click();
    await page.locator('#tool-picker input').nth(1).check();
    await page.click('#office-form .primary');
    await page.locator('#office-name').getByText('واحد اداری').waitFor();
    await page.waitForFunction(() => document.querySelector('.node-overlay')?.style.left);
    assert.equal(await page.locator('.node-overlay').count(), 2);
    await page.click('#services');
    assert.equal(await page.locator('[data-service]').count(), 2);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Reminder delivery, rules, manual approval and custom mobile workspaces passed');
}

async function checkTeam(browser) {
    const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, options) {
            return type === 'webgl2' ? null : context.call(this, type, options);
        };
    });
    const op = name => page.locator(`#team [data-op="${name}"]`).first().click();
    const field = name => page.locator(`#team [name="${name}"]`);
    const submit = () => page.click('#team form .cta');
    await page.goto(pathToFileURL(__dirname + '/index.html').href);
    await page.click('#open-team');
    await op('create');
    await field('teamName').fill('تیم نمونه');
    for (const tool of ['analysis.change', 'writing.count', 'planning.list']) {
        await page.check(`#team input[value="${tool}"]`);
    }
    await field('name-writing').fill('آوا');
    await submit();
    await page.locator('#office-name').getByText('تیم نمونه').waitFor();
    assert.equal(await page.locator('.node-overlay').count(), 3);
    assert.equal(await page.locator('[data-agent=writing]').getAttribute('data-title'), 'آوا');
    await op('add');
    await field('title').fill('گزارش');
    await field('brief').fill('یک دو سه');
    await page.check('#team input[value=analysis]');
    await page.check('#team input[value=writing]');
    await submit();
    assert.match(await page.innerText('#team [role=alert]'), /دو عدد/);
    await page.locator('#team details:visible summary').first().click();
    await field('input-analysis').fill('۸۰ ۱۲۰');
    await submit();
    assert.equal(await page.locator('#team .job').count(), 2);
    await op('batch');
    await op('view');
    assert.match(await page.innerText('#team section'), /۵۰٪/);
    await op('approve');
    assert.equal(await page.locator('.task-count').count(), 1);
    await page.locator('#team .job-title').last().click();
    assert.equal(await page.locator('#team .job-text').last().innerText(), '۳ واژه');
    await op('handoff');
    assert.equal(await field('brief').inputValue(), '۳ واژه');
    await page.check('#team input[value=planning]');
    await submit();
    await op('run');
    assert.match(await page.innerText('#team section'), /□ ۳ واژه/);
    await op('back');
    await op('edit');
    await page.uncheck('#team input[value="writing.count"]');
    await submit();
    assert.match(await page.innerText('#team [role=alert]'), /قابل حذف نیست/);
    await op('back');
    const team = await page.inputValue('#team aside select');
    await page.selectOption('#team aside select', '');
    await page.locator('#office-name').getByText('استودیو نوا').waitFor();
    assert.equal(await page.locator('#team .job').count(), 0);
    await page.selectOption('#team aside select', team);
    await page.locator('#office-name').getByText('تیم نمونه').waitFor();
    assert.equal(await page.locator('#team .job').count(), 3);
    await page.setViewportSize({width:320,height:680});
    assert.ok(await page.locator('#team .team-body').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await op('close');
    await page.click('[data-bopen=writing]');
    await page.click('#desk-jobs');
    assert.equal(await page.locator('#team .job').count(), 1);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Team creation, delegation, batch, review, handoff, desk filtering and team isolation passed');
}

async function checkStudio(browser, spatial) {
    const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    if (!spatial) await page.addInitScript(() => {
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, options) {
            return type === 'webgl2' ? null : context.call(this, type, options);
        };
    });
    await page.goto(pathToFileURL(__dirname + '/index.html').href);
    assert.equal(await page.locator('.node-overlay').count(), 5);
    await page.click('#more');
    await page.click('#open-flows');
    await page.click('#show-library');
    await page.click('#new-agent');
    await page.click('#show-library');
    await page.click('[data-item="writing.count"]');
    await page.fill('#graph-name','واژه‌سنج');
    await page.click('#save-graph');
    await page.selectOption('#projects','flow');
    await page.click('#show-library');
    await page.click('[data-tab=agents]');
    await page.click('#library button');
    await page.fill('#graph-text','یک دو سه');
    await page.click('#run-graph');
    assert.equal(await page.innerText('#outputs article p'),'۳ واژه');
    await page.click('#outputs button');
    await page.click('#show-library');
    await page.click('#linear-editor');
    await page.click('[data-act=up-1]');
    await page.click('[data-act=remove-2]');
    await page.selectOption('#flow-add', 'writing.count');
    await page.fill('#flow-brief', 'یک دو سه');
    await page.click('[data-act=run]');
    assert.equal(await page.locator('.flow-output').first().locator('i').count(), 3);
    assert.equal(await page.locator('.flow-output').last().innerText(), '۳ واژه');
    await page.selectOption('#flows aside select', 'template-2');
    await page.click('[data-act=run]');
    assert.match(await page.innerText('#flows ol'), /۵۰٪/);
    await page.selectOption('#flows aside select', 'recent-1');
    await page.click('[data-act=edit]');
    assert.equal(await page.inputValue('#flow-brief'), 'یک دو سه');
    await page.click('[data-act=link-2]');
    await page.click('[data-act=run]');
    assert.equal(await page.locator('.flow-output').last().innerText(), '۱۶ واژه');
    await page.keyboard.press('Escape');
    if (spatial) {
        await page.waitForSelector('#nova-face canvas');
        await page.click('#nova-face');
        await page.click('[data-next=tools]');
        assert.equal(await page.locator('[data-service]').count(), 10);
        await page.keyboard.press('Escape');
        await page.fill('#request-input', 'میانگین ۱۲ ۱۸ ۳۰');
        assert.match(await page.innerText('#nova-face'), /تحلیل/);
        await page.press('#request-input', 'Enter');
        await page.locator('#ws-messages').getByText(/میانگین ۲۰/).waitFor();
        await page.click('#btn-close-drawer');
        await page.click('[data-mode=bento]');
    }
    await page.click('[data-bsys=writing][data-bqidx="1"]');
    await page.locator('#ws-messages').getByText('۴ واژه').waitFor();
    await page.fill('#ws-chat-input', 'شمارش: یک دو سه');
    await page.press('#ws-chat-input', 'Enter');
    await page.locator('#ws-messages').getByText('۳ واژه').waitFor();
    await page.click('#btn-close-drawer');
    if (spatial) {
        await page.fill('#request-input', 'ایده تازه');
        await page.press('#request-input', 'Enter');
        await page.click('[data-service="design.palette"]');
        await page.waitForSelector('.swatches i');
        assert.equal(await page.locator('.swatches i').count(), 3);
        assert.match(await page.innerText('#ws-messages'), /ایده تازه/);
        await page.click('#btn-close-drawer');
    }
    await page.click('#btn-history');
    assert.equal(await page.locator('#activities details').count(), spatial ? 4 : 2);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Nova studio, routing, local calculations and history passed, WebGL:', spatial);
}

(async () => {
    const browser = await chromium.launch({
        executablePath: process.env.CHROMIUM_PATH,
        args: ['--enable-unsafe-swiftshader'],
    });
    try {
        await checkTeam(browser);
        await checkStudio(browser, false);
        await checkStudio(browser, true);
        await check(browser);
        await checkPrograms(browser);
        await checkRoom(browser);
    } finally {
        await browser.close();
    }
})();
