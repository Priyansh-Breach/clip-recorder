import { chromium } from 'playwright-core';
import assert from 'node:assert';
const ctx = await chromium.launchPersistentContext(process.argv[2], {
  channel: 'chrome', headless: false,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen'],
});
const page = ctx.pages()[0] ?? await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:4318/recorder.html');
await page.selectOption('#source', 'local');
await page.waitForFunction(() => el.cam.videoWidth > 0);
await page.click('#rec');
await page.waitForFunction(() => !el.bar.hidden, null, { timeout: 20000 }).catch(() => {});
const mid = await page.evaluate(() => ({ status: el.status.textContent, pip: !!pip, inPip: el.float.ownerDocument !== document, camPlaying: !el.cam.paused && el.cam.videoWidth > 0, state: recorder?.state }));
console.log('mid', mid);
assert.equal(mid.state, 'recording');
await page.evaluate(() => el.pause.click());
assert.equal(await page.evaluate(() => recorder.state), 'paused');
await page.evaluate(() => el.pause.click());
await page.waitForTimeout(3000);
const time = await page.evaluate(() => el.time.textContent);
await page.evaluate(() => el.stop.click());
await page.waitForFunction(() => !el.done.hidden);
const end = await page.evaluate(async () => ({ size: (await (await fetch(el.save.href)).blob()).size, name: el.save.download, pip: !!pip, back: el.float.ownerDocument === document,
  dur: await new Promise(r => { el.result.onloadedmetadata = () => r(el.result.videoWidth); if (el.result.readyState) r(el.result.videoWidth); }) }));
console.log('time', time, 'end', end, 'errors', errors);
assert(end.size > 10000 && end.back && !end.pip && end.dur > 0 && !errors.length);
// discard path
await page.click('#again');
await page.click('#rec');
await page.waitForFunction(() => !el.bar.hidden, null, { timeout: 20000 });
await page.evaluate(() => el.trash.click());
await page.waitForFunction(() => el.status.textContent.includes('discarded'));
assert(await page.evaluate(() => el.done.hidden && !recorder));
// phone page: pairs, sends the cropped square, crop moves, camera switch keeps the link
await page.selectOption('#source', 'phone');
await page.waitForFunction(() => el.link.textContent.includes('#'), null, { polling: 500 });
const phone = await ctx.newPage();
phone.on('pageerror', e => errors.push(e.message));
await phone.goto('http://localhost:4318/phone.html#' + await page.evaluate(() => el.link.textContent.split('#')[1]));
await page.waitForFunction(() => el.cam.videoWidth === 640 && el.cam.videoHeight === 640, null, { polling: 500, timeout: 20000 });
await phone.fill('#size', '40');
const box = await phone.locator('#wrap').boundingBox();
await phone.mouse.move(box.x + 5, box.y + 5);
await phone.mouse.down();
await phone.mouse.up();
const c = await phone.evaluate(() => ({ ...crop, ring: ring.getBoundingClientRect().left - wrap.getBoundingClientRect().left }));
console.log('crop', c);
assert(c.d === 0.4 && c.x < 0.3 && c.y < 0.3 && c.ring >= 0); // moved to the corner, clamped inside
await phone.click('#flip');
await phone.waitForFunction(() => !front && v.videoWidth > 0 && v.srcObject.active);
await phone.waitForTimeout(1500);
assert(await phone.evaluate(() => g.getImageData(320, 320, 1, 1).data[3] === 255)); // still drawing frames
assert(await phone.evaluate(() => s.textContent) === 'Link: connected' && !errors.length, errors.join());
console.log('OK');
await ctx.close();
