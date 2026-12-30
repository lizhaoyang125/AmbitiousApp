import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopHours, clockText } from '../assets/ShopHours.ts';

test('the four wave boundaries match scheduled arrivals and skip ends at closing', () => {
    const hours = new ShopHours();
    for (const [time, admitted, endCount] of [
        ['08:00', 0, 10], ['11:00', 10, 25], ['14:00', 25, 35], ['17:00', 35, 50],
    ]) {
        assert.equal(clockText(hours.time), time);
        assert.equal(hours.ready(admitted), true);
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
