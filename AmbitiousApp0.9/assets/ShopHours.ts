// Times are minutes since midnight. One real second advances 90 shop seconds.
export const wakeUp = 6 * 60;
export const opening = 8 * 60;
export const closing = 20 * 60;
const waves = [
    { name: '早市', start: opening, end: 11 * 60, visitors: 10 },
    { name: '午高峰', start: 11 * 60, end: 14 * 60, visitors: 15 },
    { name: '下午', start: 14 * 60, end: 17 * 60, visitors: 10 },
    { name: '晚高峰', start: 17 * 60, end: closing, visitors: 15 },
];

export function isWeekend(day: number) { return day % 7 === 6 || day % 7 === 0; }

export function dailyVisitors(weekend: boolean, attraction: number, share = 1) {
    return Math.max(5,Math.round((weekend ? 60 : 50) * (100 + attraction) / 100 * share));
}

function schedule(weekend: boolean, attraction: number, share: number, random?: () => number) {
    // Round cumulative targets so rounding individual periods cannot change the daily total.
    let weight = 0, assigned = 0;
    const total = dailyVisitors(weekend, attraction, share);
    const periods = waves.map(w => {
        weight += w.visitors;
        const target = Math.round(total * weight / 50);
        const visitors = target - assigned;
        assigned = target;
        return { ...w, visitors };
    });
    const arrivals: number[] = [];
    for (const period of periods) {
        spread(arrivals, period.start, period.end, period.visitors, random);
    }
    return { periods, arrivals };
}

// One customer per slot. Even at opposite jitter extremes the gap is at least a third of a slot.
function spread(times: number[], start: number, end: number, count: number, random?: () => number) {
    if (!count) return;
    const interval = (end - start) / count;
    for (let i = 0; i < count; i++) {
        const jitter = i && random ? (random() * 2 - 1) / 3 : 0;
        times.push(start + (i + jitter) * interval);
    }
}

export function clockText(minutes: number) {
    const two = (n: number) => n < 10 ? '0' + n : String(n);
    return two(Math.floor(minutes / 60)) + ':' + two(Math.floor(minutes % 60));
}

export class ShopHours {
    private minutes = opening;
    readonly weekend: boolean;
    private readonly schedule: ReturnType<typeof schedule>;
    readonly share: number;
    constructor(day = 1, random: (() => number) | null = Math.random, attraction = 0, share = 1) {
        if (!Number.isFinite(share) || share <= 0 || share > 1 || !Number.isFinite(attraction) || attraction <= -100)
            throw Error('无效的商圈客流');
        this.share = share;
        this.weekend = isWeekend(day);
        this.schedule = schedule(this.weekend, attraction, share, random ?? undefined);
    }
    get exactTime() { return this.minutes; }
    get arrivals() { return this.schedule.arrivals; }

    static restore(minutes: number, admitted: number, day = 1, saved?: number[], grouped = false, attraction = 0, share = 1) {
        // Use the old evenly spaced timetable to validate legacy saves.
        const clock = new ShopHours(day, null, attraction, share);
        const { arrivals } = clock.schedule;
        if (saved !== undefined) {
            if (!Array.isArray(saved) || saved.length !== arrivals.length || saved.some((time, i) => {
                const wave = clock.schedule.periods.find(w => arrivals[i] < w.end);
                return !Number.isFinite(time) || time < wave.start || time >= wave.end
                    || (i > 0 && time <= saved[i - 1]) || (i === 0 && time !== opening);
            })) throw Error('无效的到店时间');
            clock.schedule.arrivals = saved.slice();
        }
        if (!Number.isFinite(minutes) || !Number.isInteger(admitted) || admitted < 0 || admitted > arrivals.length
            || minutes < (clock.arrivals[admitted - 1] ?? opening) || minutes > clock.nextTime(admitted))
            throw Error('营业时间与客流不符');
        clock.minutes = minutes;
        // Preserve completed arrivals. Migrate only the unseen part of old rush schedules.
        if (grouped || saved === undefined) {
            const times = clock.arrivals.slice(0, admitted);
            let total = 0;
            for (const period of clock.schedule.periods) {
                total += period.visitors;
                const remaining = total - times.length;
                if (remaining <= 0) continue;
                const start = remaining === period.visitors ? period.start : grouped && saved
                    ? minutes + (period.end - minutes) / (remaining + 1) : clock.nextTime(admitted);
                spread(times, start, period.end, remaining, Math.random);
            }
            clock.schedule.arrivals = times;
        }
        return clock;
    }
    // A background store shares the displayed time but has its own arrival schedule.
    follow(minutes: number, admitted: number) {
        this.minutes = minutes;
        while (admitted < this.arrivals.length && this.arrivals[admitted] <= minutes) admitted++;
        return admitted;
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

    skip() {
        const next = this.waveEndCount;
        this.minutes = this.wave.end;
        // Leave the floor empty until the next shopper is due, including after a reload.
        if (!this.ended && this.arrivals[next] === this.minutes) {
            this.arrivals[next] = (this.minutes + Math.min(this.arrivals[next + 1] ?? closing, this.wave.end)) / 2;
        }
    }
}
