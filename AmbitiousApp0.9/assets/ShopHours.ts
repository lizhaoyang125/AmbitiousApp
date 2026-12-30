// Times are minutes since midnight. One real second advances 90 shop seconds.
export const opening = 8 * 60;
export const closing = 20 * 60;
const waves = [
    { name: '早市', start: opening, end: 11 * 60, visitors: 10 },
    { name: '午高峰', start: 11 * 60, end: 14 * 60, visitors: 15 },
    { name: '下午', start: 14 * 60, end: 17 * 60, visitors: 10 },
    { name: '晚高峰', start: 17 * 60, end: closing, visitors: 15 },
];

export function isWeekend(day: number) { return day % 7 === 6 || day % 7 === 0; }

function schedule(weekend: boolean, random?: () => number, alreadyAdmitted = 0) {
    const periods = waves.map(w => ({ ...w, visitors: weekend ? Math.round(w.visitors * 1.2) : w.visitors }));
    const arrivals: number[] = [];
    for (const wave of periods) {
        const interval = (wave.end - wave.start) / wave.visitors;
        // Keep each wave's headcount. A rush can now fill a long aisle.
        const peak = wave.visitors >= 15;
        const offset = Math.max(0, alreadyAdmitted - arrivals.length);
        const openingGroup = random ? (peak ? 6 : 5) + Math.floor(random() * 2) : 1;
        for (let i = 0; i < wave.visitors;) {
            let time = wave.start + i * interval;
            if (!random || arrivals.length < alreadyAdmitted) {
                arrivals.push(time);
                i++;
                continue;
            }
            const first = i === 0 || arrivals.length === alreadyAdmitted;
            const size = Math.min(wave.visitors - i, first ? openingGroup : 1 + Math.floor(random() * (peak ? 4 : 2)));
            if (!first) {
                // Spread the remaining visitors across the wave instead of leaving a long gap.
                const remaining = wave.visitors - offset - openingGroup;
                const slot = (wave.end - wave.start - offset * interval) / (remaining + 1);
                time = wave.start + offset * interval + slot * (i - offset - openingGroup + 1 + (random() - 0.5) * 0.5);
            }
            arrivals.push(time);
            for (let j = 1; j < size; j++) {
                time += 0.9 + random() * 0.75;
                arrivals.push(time);
            }
            i += size;
        }
    }
    return { periods, arrivals };
}

export function clockText(minutes: number) {
    const two = (n: number) => n < 10 ? '0' + n : String(n);
    return two(Math.floor(minutes / 60)) + ':' + two(Math.floor(minutes % 60));
}

export class ShopHours {
    private minutes = opening;
    readonly weekend: boolean;
    private readonly schedule: ReturnType<typeof schedule>;
    constructor(day = 1, random: (() => number) | null = Math.random) {
        this.weekend = isWeekend(day);
        this.schedule = schedule(this.weekend, random ?? undefined);
    }
    get exactTime() { return this.minutes; }
    get arrivals() { return this.schedule.arrivals; }

    static restore(minutes: number, admitted: number, day = 1, saved?: number[]) {
        // Use the old evenly spaced timetable to validate legacy saves.
        const clock = new ShopHours(day, null);
        const { arrivals } = clock.schedule;
        if (saved !== undefined) {
            if (!Array.isArray(saved) || saved.length !== arrivals.length || saved.some((time, i) => {
                const wave = clock.schedule.periods.find(w => arrivals[i] < w.end);
                return !Number.isFinite(time) || time < wave.start || time >= wave.end
                    || (i > 0 && time <= saved[i - 1]) || (arrivals[i] === wave.start && time !== wave.start);
            })) throw Error('无效的到店时间');
            clock.schedule.arrivals = saved.slice();
        }
        if (!Number.isFinite(minutes) || !Number.isInteger(admitted) || admitted < 0 || admitted > arrivals.length
            || minutes < (clock.arrivals[admitted - 1] ?? opening) || minutes > clock.nextTime(admitted))
            throw Error('营业时间与客流不符');
        clock.minutes = minutes;
        // Keep the next promised visit, then spread the remaining arrivals into random groups.
        if (saved === undefined) clock.schedule.arrivals = schedule(clock.weekend, Math.random, admitted).arrivals;
        return clock;
    }
    get time() { return Math.floor(this.minutes); }
    get ended() { return this.minutes >= closing; }
    get wave() {
        const { periods } = this.schedule;
        return periods.find(wave => this.minutes < wave.end) || periods[periods.length - 1];
    }

    tick(seconds: number, admitted: number) {
        // Stop on arrival events so even a long frame cannot skip a visitor.
        const limit = this.nextTime(admitted);
        this.minutes = Math.min(this.minutes + seconds * 1.5, limit);
    }

    ready(admitted: number) {
        return !this.ended && this.nextTime(admitted) <= this.minutes;
    }

    nextTime(admitted: number) { return this.schedule.arrivals[admitted] ?? closing; }

    get waveEndCount() {
        return this.schedule.arrivals.filter(time => time < this.wave.end).length;
    }

    skip() { this.minutes = this.wave.end; }
}
