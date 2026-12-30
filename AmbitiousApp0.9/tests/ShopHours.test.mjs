import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopHours, clockText } from '../assets/ShopHours.ts';

test('skipping clears the floor until the next arrival and ends at closing', () => {
    const hours = new ShopHours();
    for (const [time, admitted, endCount] of [
        ['08:00', 0, 10], ['11:00', 10, 25], ['14:00', 25, 35], ['17:00', 35, 50],
    ]) {
        assert.equal(clockText(hours.time), time);
        assert.equal(hours.ready(admitted), admitted === 0);
        const restored = ShopHours.restore(hours.exactTime, admitted, 1, hours.arrivals);
        assert.equal(restored.ready(admitted), admitted === 0);
        assert.equal(hours.ready(admitted + 1), false);
        assert.equal(hours.waveEndCount, endCount);
        hours.skip();
    }
    assert.equal(clockText(hours.time), '20:00');
    assert.equal(hours.ended, true);
    assert.equal(hours.ready(50), false);
});

test('the clock never drops a customer when checkout runs long', () => {
    const hours = new ShopHours();
    let admitted = 0;
    while (!hours.ended && admitted < 51) {
        assert.ok(hours.ready(admitted));
        admitted++;
        hours.tick(60, admitted);
    }
    assert.equal(admitted, 50);
    assert.equal(hours.ended, true);
});

test('weekend timetable survives reload at each wave and transitions back to Monday', () => {
    for (const day of [6, 7, 13, 14]) {
        let hours = new ShopHours(day);
        for (const end of [12, 30, 42, 60]) {
            assert.equal(hours.waveEndCount, end);
            hours.skip();
            hours = ShopHours.restore(hours.exactTime, end, day);
        }
        assert.equal(hours.ended, true);
        assert.equal(hours.ready(60), false);
    }
    assert.equal(new ShopHours(15).waveEndCount, 10);
    assert.equal(ShopHours.restore(20 * 60, 50).ended, true);
    assert.throws(() => ShopHours.restore(20 * 60, 50, 7));
});

test('individual arrivals have bounded random gaps throughout the day, even across period changes', () => {
    for (const day of [1, 6]) {
        let flip = false;
        const hours = new ShopHours(day, () => (flip = !flip) ? 0 : 1);
        const times = [...hours.arrivals, 1200];
        for (let i = 1; i < times.length; i++) {
            const gap = times[i] - times[i-1];
            assert.ok(gap >= 10/3 - 1e-6 && gap <= 30, String(gap));
        }
    }
});

test('migration keeps already admitted customers, then spreads outstanding visits only once', () => {
    const old = new ShopHours(1, null).arrivals;
    old.splice(0, 5, 480, 481, 482, 483, 484);
    const clock = ShopHours.restore(481.5, 2, 1, old, true);
    assert.deepEqual(clock.arrivals.slice(0, 2), [480, 481]);
    assert.ok(clock.nextTime(2) > 490);
    assert.equal(clock.waveEndCount, 10);
    assert.deepEqual(ShopHours.restore(481.5, 2, 1, clock.arrivals).arrivals, clock.arrivals);
});
