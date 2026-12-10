/* Split Calculator engine - pure functions, no DOM. Works in browser and Node. */
(function (root) {
  'use strict';

  /* group: 'race' = race pacing profiles (from pacing research), 'tactic' = race tactics and run-walk,
     'workout' = common training-run formats, 'marathon' = marathon-pace templates. */
  const MP_IDS = ['mplong', 'mpfinish', 'mpbuild', 'mpintervals'];
  const STRATEGIES = [
    { id: 'even', group: 'race', name: 'Even pace', blurb: 'One steady pace from start to finish. Recent 5,000 m and 10,000 m world records were run close to this, and it is the usual advice for most runners.' },
    { id: 'negative', group: 'race', name: 'Negative split', blurb: 'Run the second part faster than the first. Start controlled, finish strong. Set where the change happens and whether it is sudden or gradual.' },
    { id: 'positive', group: 'race', name: 'Fast start (positive split)', blurb: 'Bank time early, then fade. Choose where the fade begins and whether it is even or steeper late, as in many ultras.' },
    { id: 'ushape', group: 'race', name: 'U-shaped (parabolic)', blurb: 'Faster first and last stretches, steadier middle. The shape of many distance world records (Tucker et al., 2006).' },
    { id: 'jshape', group: 'race', name: 'J-shaped', blurb: 'Start quicker than the middle, settle, then an end spurt that is the fastest part of the race.' },
    { id: 'revj', group: 'race', name: 'Reverse J', blurb: 'Fastest at the start, settle in the middle, then a smaller end spurt.' },
    { id: 'allout', group: 'race', name: 'All-out start', blurb: 'Go hard from the gun and let the pace settle as fatigue builds. Best suited to short races (Abbiss & Laursen, 2008).' },
    { id: 'fade', group: 'race', name: 'Realistic late fade', blurb: 'Steady running, then a slowdown that grows towards the finish. Matches how most recreational marathons actually unfold, with the drop after about 30 km.' },
    { id: 'vwave', group: 'race', name: 'Variable pace (wave)', blurb: 'Pace rises and falls in smooth waves of a set length, as in variable-pacing studies or a rolling course run by effort.' },
    { id: 'desc', group: 'race', name: 'Descending blocks', blurb: 'Each block (for example each 5 km) a little faster than the one before. A stepped negative split.' },
    { id: 'blocks3', group: 'race', name: 'Three-block plan', blurb: 'Easy, goal pace, then hard, like the 10-10-10 marathon plan (10 mi easy, 10 mi steady, 10K strong).' },
    { id: 'mcmillan3', group: 'race', name: 'Hold back, settle, race', blurb: 'Hold back over the opening kilometres, settle at goal pace through the middle, then race the final stretch. A common coaching plan for the half and full marathon.' },
    { id: 'bank', group: 'race', name: 'Bank then hold', blurb: 'Run the first part faster than goal pace to bank time, ease into a steady pace, then hold it to the line.' },
    { id: 'longkick', group: 'race', name: 'Long kick (wind-up)', blurb: 'Even pace, then wind the speed up steadily over the last few kilometres instead of a short sprint.' },
    { id: 'controlled', group: 'tactic', name: 'Controlled start', blurb: 'Hold back for the opening stretch while the field settles, then lock into an even pace.' },
    { id: 'getaway', group: 'tactic', name: 'Fast getaway', blurb: 'A quick first few hundred metres to get clear of a crowded start or into position, then settle to even pace.' },
    { id: 'sitkick', group: 'tactic', name: 'Sit and kick', blurb: 'Even pace, saving energy for a hard, short sprint to the line.' },
    { id: 'midsurge', group: 'tactic', name: 'Mid-race surge', blurb: 'Even running with a sustained tactical surge in the middle to break away, then settle.' },
    { id: 'multisurge', group: 'tactic', name: 'Repeated surges', blurb: 'Several hard surges spread through the race to test rivals, each followed by a short recovery before settling back.' },
    { id: 'breakaway', group: 'tactic', name: 'Late breakaway', blurb: 'Sit in at an even pace, surge hard at the chosen point to break contact, then hold the faster pace to the finish.' },
    { id: 'track', group: 'tactic', name: 'Track race (laps)', blurb: 'Quick first lap for position, even laps through the middle, and a kick over the final lap or two.' },
    { id: 'runwalk', group: 'tactic', name: 'Run-walk (by distance)', blurb: 'Planned walk breaks at fixed distances (Galloway method). Running pace adjusts so the total still hits the goal.' },
    { id: 'runwalkT', group: 'tactic', name: 'Run-walk (by time)', blurb: 'Galloway-style ratio such as run 4 min, walk 1 min, repeated. Running pace adjusts so the total still hits the goal.' },
    { id: 'aidwalk', group: 'tactic', name: 'Walk the aid stations', blurb: 'Run steadily and walk briefly through each drink station (often every 5 km in a marathon) to drink properly.' },
    { id: 'progressive', group: 'workout', name: 'Progression run', blurb: 'Pace drops from an easy start to a hard finish, smoothly or in steps.' },
    { id: 'fastfinish', group: 'workout', name: 'Fast-finish long run', blurb: 'Steady running, then the last part at a quicker pace. A staple of marathon long runs.' },
    { id: 'strides', group: 'workout', name: 'Steady run + strides', blurb: 'Constant-pace run finished with short, fast strides and easy recoveries. Set stride time and pace, and recovery time and pace.' },
    { id: 'tempo', group: 'workout', name: 'Tempo run', blurb: 'Easy warm-up, a sustained comfortably hard block, easy cool-down.' },
    { id: 'interval', group: 'workout', name: 'Intervals', blurb: 'Warm-up, hard reps (by distance or time) with recoveries, cool-down.' },
    { id: 'ladder', group: 'workout', name: 'Ladder intervals', blurb: 'Reps that get longer, then shorter again (e.g. 400-800-1200-800-400 m), with recoveries between.' },
    { id: 'alternating', group: 'workout', name: 'Alternating', blurb: 'Fast and easy stretches of set lengths take turns.' },
    { id: 'fartlek', group: 'workout', name: 'Fartlek', blurb: 'Speed play: surges of varied length and effort with easier running between. Change the pattern to reshuffle.' },
    { id: 'surges', group: 'workout', name: 'Steady with surges', blurb: 'Steady running with a short surge at regular distances. Practises changing gear.' },
    { id: 'sandwich', group: 'workout', name: 'Tempo sandwich', blurb: 'Two tempo blocks split by an easy recovery stretch, with a warm-up and cool-down.' },
    { id: 'pyramids', group: 'workout', name: 'Alternating pyramids', blurb: 'Several pyramids back to back. Each one builds to a fast peak and eases off; alternate flips every other pyramid so it dips slow in the middle.' },
    { id: 'pyramid', group: 'workout', name: 'Pyramid', blurb: 'Ease in, peak, ease out. The fastest splits sit around the peak point.' },
    { id: 'stairs', group: 'workout', name: 'Stair steps', blurb: 'Hold a pace for a block, then step faster. Each block is quicker than the last.' },
    { id: 'mplong', group: 'marathon', mp: true, name: 'Marathon-pace block', blurb: 'Easy running with one or more blocks at your marathon pace. The easy parts adjust so the total still matches your goal.' },
    { id: 'mpfinish', group: 'marathon', mp: true, name: 'Marathon-pace finish', blurb: 'Easy start, then the last stretch at marathon pace. A classic long-run finish.' },
    { id: 'mpbuild', group: 'marathon', mp: true, name: 'Marathon pace to faster', blurb: 'Easy, then a marathon-pace block, then a faster finish. Practises moving up a gear on tired legs.' },
    { id: 'mpintervals', group: 'marathon', mp: true, name: 'Marathon-pace repeats', blurb: 'Warm-up, repeated marathon-pace blocks with easy recoveries, then a cool-down.' }
  ];

  /* Per-strategy settings. v = pace swing in percent. Position and length settings are either
     native % of the run ('pct') or native km ('km'); the other unit is offered and converted. */
  const PARAM_DEFAULTS = {
    even: {},
    negative: { v: 2, at: 50, ramp: 0 },
    positive: { v: 2, from: 0, curve: 0 },
    ushape: { v: 2, low: 50, endv: 100 },
    jshape: { v: 2, low: 50 },
    revj: { v: 2, low: 60 },
    allout: { v: 8, tau: 12 },
    fade: { v: 6, from: 70, curve: 2 },
    vwave: { v: 2, wl: 2 },
    desc: { v: 4, blk: 5 },
    blocks3: { v: 3, a: 38, b: 38 },
    mcmillan3: { v: 2, hold: 10, race: 10 },
    bank: { v: 3, len: 30, ramp: 2 },
    longkick: { v: 5, last: 3 },
    controlled: { v: 3, first: 15 },
    getaway: { v: 6, len: 0.4 },
    sitkick: { v: 6, last: 8 },
    midsurge: { v: 3, at: 50, len: 15 },
    multisurge: { v: 5, n: 3, len: 0.4, start: 20, end: 85, rec: 0.4, rv: 2 },
    breakaway: { v: 3, at: 75, surge: 0.5, sv: 4 },
    track: { lap: 0.4, fv: 3, kv: 6, klen: 1 },
    runwalk: { every: 1.6, ws: 60, wp: 540, first: 0, noLast: 0 },
    aidwalk: { every: 5, ws: 20, wp: 600, first: 0, noLast: 2 },
    runwalkT: { run: 4, walk: 1, wp: 540, first: 0 },
    progressive: { v: 2, from: 0, steps: 0 },
    fastfinish: { v: 3, last: 25 },
    strides: { n: 6, sec: 20, sp: 240, rec: 60, rp: 480, last: 1, cd: 0 },
    tempo: { v: 6, wu: 2, cd: 1.5, prog: 0 },
    interval: { v: 8, wu: 1.5, n: 5, rep: 1, repSec: 0, rec: 0.4, recSec: 0, rv: 0, cd: 1, extra: 1 },
    ladder: { v: 8, wu: 1.5, step: 0.4, rungs: 3, down: 1, rec: 0.4, sets: 1, sh: 0, cd: 1.5, extra: 1 },
    alternating: { v: 2, on: 1, off: 1, wu: 0, cd: 0 },
    fartlek: { v: 4, on: 0.5, off: 1, wu: 1.5, cd: 1, seed: 1 },
    surges: { v: 6, start: 2, every: 2, len: 0.2, lenSec: 0, end: 1 },
    sandwich: { v: 6, wu: 1.5, a: 2.5, mid: 1.5, b: 2.5, cd: 1, extra: 2 },
    pyramid: { v: 2, peak: 50, count: 1, alt: 0 },
    pyramids: { v: 3, peak: 50, count: 3, alt: 1 },
    stairs: { v: 2, steps: 4 },
    mplong: { start: 25, len: 50, n: 1, rest: 1 },
    mpfinish: { len: 40 },
    mpbuild: { easy: 30, mpl: 40, v: 4 },
    mpintervals: { v: 0, n: 3, blkLen: 0, rest: 1, wu: 3, cd: 2 }
  };
  /* Adjust-panel definitions: [key, label, min, max, step, format, position kind ('pct' | 'km'), text for 0]. */
  const UI_DEFS = {
    negative: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['at', 'Speed up at', 20, 80, 1, 'pct', 'pct'], ['ramp', 'Change over', 0, 5, 0.1, 'km', 0, 'sudden']],
    positive: [['v', 'Start to finish swing', 0.5, 8, 0.5, 'sw'], ['from', 'Fade starts at', 0, 80, 1, 'pct', 'pct', 'the start'], ['curve', 'Fade shape', 0, 2, 1, 'curve']],
    ushape: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['low', 'Slowest point at', 20, 80, 1, 'pct', 'pct'], ['endv', 'Finish speed-up vs start', 0, 200, 10, 'pctv']],
    jshape: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['low', 'Slowest point at', 20, 80, 1, 'pct', 'pct']],
    revj: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['low', 'Slowest point at', 20, 80, 1, 'pct', 'pct']],
    allout: [['v', 'Start faster by', 2, 20, 0.5, 'pctv'], ['tau', 'Settles over about', 2, 50, 1, 'pct', 'pct']],
    fade: [['v', 'Slower by the finish', 1, 20, 0.5, 'pctv'], ['from', 'Slowdown starts at', 30, 95, 1, 'pct', 'pct'], ['curve', 'How late it bites', 1, 3, 0.5, 'x']],
    vwave: [['v', 'Pace swing', 0.5, 6, 0.5, 'sw'], ['wl', 'Wave length', 0.4, 10, 0.1, 'km']],
    desc: [['v', 'First to last block', 1, 10, 0.5, 'pctv'], ['blk', 'Block length', 0.5, 10, 0.5, 'km', 'km']],
    blocks3: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['a', 'First (easy) block', 10, 60, 1, 'pct', 'pct'], ['b', 'Middle (goal) block', 10, 60, 1, 'pct', 'pct']],
    mcmillan3: [['v', 'Pace swing', 0.5, 6, 0.5, 'sw'], ['hold', 'Hold back for', 1, 20, 0.5, 'km', 'km'], ['race', 'Race the last', 1, 20, 0.5, 'km', 'km']],
    bank: [['v', 'Bank faster by', 1, 8, 0.5, 'pctv'], ['len', 'Banking stretch', 5, 60, 1, 'pct', 'pct'], ['ramp', 'Ease into steady over', 0, 5, 0.1, 'km', 0, 'sudden']],
    longkick: [['v', 'Faster by the line', 1, 15, 0.5, 'pctv'], ['last', 'Wind up over the last', 0.4, 10, 0.1, 'km', 'km']],
    controlled: [['v', 'Start slower by', 0.5, 8, 0.5, 'pctv'], ['first', 'Hold back for', 2, 50, 1, 'pct', 'pct']],
    getaway: [['v', 'Getaway faster by', 1, 15, 0.5, 'pctv'], ['len', 'Getaway length', 0.1, 3, 0.1, 'km', 'km']],
    sitkick: [['v', 'Kick faster by', 1, 15, 0.5, 'pctv'], ['last', 'Kick for the last', 1, 30, 1, 'pct', 'pct']],
    midsurge: [['v', 'Surge faster by', 1, 10, 0.5, 'pctv'], ['at', 'Surge centred at', 10, 90, 1, 'pct', 'pct'], ['len', 'Surge length', 2, 50, 1, 'pct', 'pct']],
    multisurge: [['v', 'Surge faster by', 2, 15, 0.5, 'pctv'], ['n', 'Surges', 1, 8, 1, 'x'], ['len', 'Surge length', 0.1, 2, 0.1, 'km'],
      ['rec', 'Recovery after each', 0, 2, 0.1, 'km', 0, 'none'], ['rv', 'Recovery slower by', 0, 6, 0.5, 'pctv'],
      ['start', 'First surge at', 5, 60, 1, 'pct', 'pct'], ['end', 'Last surge by', 40, 95, 1, 'pct', 'pct']],
    breakaway: [['v', 'Faster after the break by', 1, 8, 0.5, 'pctv'], ['at', 'Break at', 40, 95, 1, 'pct', 'pct'], ['surge', 'Surge length', 0.1, 2, 0.1, 'km'], ['sv', 'Surge extra speed', 1, 10, 0.5, 'pctv']],
    track: [['lap', 'Lap length', 0.2, 1, 0.1, 'km'], ['fv', 'First lap faster by', 0, 10, 0.5, 'pctv'], ['kv', 'Kick faster by', 0, 15, 0.5, 'pctv'], ['klen', 'Kick for', 0.5, 3, 0.5, 'laps']],
    runwalk: [['every', 'Walk every', 0.4, 10, 0.1, 'km'], ['ws', 'Walk for', 10, 300, 5, 's'], ['wp', 'Walking pace', 480, 1200, 10, 'pace'],
      ['first', 'First walk at', 0, 10, 0.1, 'km', 0, 'same as every'], ['noLast', 'No walks in the last', 0, 10, 0.5, 'km', 0, 'off']],
    aidwalk: [['every', 'Aid station every', 1, 10, 0.5, 'km'], ['ws', 'Walk for', 5, 120, 5, 's'], ['wp', 'Walking pace', 480, 1200, 10, 'pace'],
      ['first', 'First station at', 0, 10, 0.5, 'km', 0, 'same as every'], ['noLast', 'No walks in the last', 0, 10, 0.5, 'km', 0, 'off']],
    runwalkT: [['run', 'Run for', 0.5, 15, 0.5, 'min'], ['walk', 'Walk for', 0.25, 5, 0.25, 'min'], ['wp', 'Walking pace', 480, 1200, 10, 'pace'], ['first', 'First run lasts', 0, 30, 1, 'min', 0, 'same as the rest']],
    progressive: [['v', 'Start to finish swing', 0.5, 8, 0.5, 'sw'], ['from', 'Build starts at', 0, 80, 1, 'pct', 'pct', 'the start'], ['steps', 'Build in', 0, 10, 1, 'steps']],
    fastfinish: [['v', 'Finish faster by', 1, 12, 0.5, 'pctv'], ['last', 'Fast for the last', 5, 60, 1, 'pct', 'pct']],
    strides: [['n', 'Strides', 1, 12, 1, 'x'], ['sec', 'Each stride', 10, 60, 5, 's'], ['sp', 'Stride pace', 150, 420, 5, 'pace'],
      ['rec', 'Recovery', 15, 180, 5, 's'], ['rp', 'Recovery pace', 240, 1200, 10, 'pace'], ['last', 'Recovery after the last stride', 0, 1, 1, 'onoff'],
      ['cd', 'Easy running after the strides', 0, 3, 0.1, 'km', 0, 'none']],
    tempo: [['v', 'Tempo faster than easy by', 2, 15, 0.5, 'pctv'], ['wu', 'Warm-up', 0, 10, 0.1, 'km', 'km'], ['cd', 'Cool-down', 0, 10, 0.1, 'km', 'km'], ['prog', 'Tempo speeds up by', 0, 6, 0.5, 'pctv']],
    interval: [['v', 'Reps faster than easy by', 2, 25, 0.5, 'pctv'], ['wu', 'Warm-up', 0, 10, 0.1, 'km', 'km'], ['n', 'Reps', 0, 20, 1, 'reps'],
      ['rep', 'Rep distance', 0.1, 5, 0.1, 'km'], ['repSec', 'Rep by time instead', 0, 900, 15, 's', 0, 'off (use distance)'],
      ['rec', 'Recovery distance', 0.1, 3, 0.1, 'km'], ['recSec', 'Recovery by time instead', 0, 300, 15, 's', 0, 'off (use distance)'],
      ['rv', 'Recovery slower than easy by', 0, 30, 1, 'pctv'], ['cd', 'Cool-down', 0, 10, 0.1, 'km', 'km'], ['extra', 'Spare distance goes to', 0, 1, 1, 'extra2']],
    ladder: [['v', 'Reps faster than easy by', 2, 25, 0.5, 'pctv'], ['wu', 'Warm-up', 0, 10, 0.1, 'km', 'km'], ['step', 'Rung step', 0.1, 2, 0.1, 'km'],
      ['rungs', 'Rungs up', 2, 8, 1, 'x'], ['down', 'Come back down', 0, 1, 1, 'onoff'], ['sets', 'Ladders', 1, 4, 1, 'x'],
      ['rec', 'Recovery', 0.1, 2, 0.1, 'km'], ['sh', 'Shorter rungs faster by', 0, 8, 0.5, 'pctv'], ['cd', 'Cool-down', 0, 10, 0.1, 'km', 'km'], ['extra', 'Spare distance goes to', 0, 1, 1, 'extra2']],
    alternating: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['on', 'Fast stretch', 0.2, 5, 0.1, 'km'], ['off', 'Easy stretch', 0.2, 5, 0.1, 'km'],
      ['wu', 'Warm-up', 0, 5, 0.1, 'km', 'km'], ['cd', 'Cool-down', 0, 5, 0.1, 'km', 'km']],
    fartlek: [['v', 'Surge swing', 1, 10, 0.5, 'sw'], ['on', 'Typical surge', 0.1, 3, 0.1, 'km'], ['off', 'Typical easy gap', 0.2, 5, 0.1, 'km'],
      ['wu', 'Warm-up', 0, 5, 0.1, 'km', 'km'], ['cd', 'Cool-down', 0, 5, 0.1, 'km', 'km'], ['seed', 'Pattern', 1, 20, 1, 'x']],
    surges: [['v', 'Surge faster by', 1, 15, 0.5, 'pctv'], ['every', 'Surge every', 0.5, 5, 0.1, 'km'], ['len', 'Surge length', 0.1, 1.5, 0.1, 'km'],
      ['lenSec', 'Surge by time instead', 0, 120, 5, 's', 0, 'off (use distance)'], ['start', 'First block starts after', 0, 10, 0.1, 'km', 'km'], ['end', 'No surges in the last', 0, 10, 0.1, 'km', 'km']],
    sandwich: [['v', 'Tempo faster than easy by', 2, 15, 0.5, 'pctv'], ['wu', 'Warm-up', 0, 10, 0.1, 'km', 'km'], ['a', 'First tempo', 0.5, 10, 0.1, 'km'],
      ['mid', 'Easy between', 0.2, 8, 0.1, 'km'], ['b', 'Second tempo', 0.5, 10, 0.1, 'km'], ['cd', 'Cool-down', 0, 10, 0.1, 'km', 'km'], ['extra', 'Spare distance goes to', 0, 2, 1, 'extra3']],
    pyramid: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['peak', 'Fastest at', 20, 80, 5, 'inpct'], ['count', 'Pyramids', 1, 8, 1, 'x'], ['alt', 'Alternate direction', 0, 1, 1, 'onoff']],
    pyramids: [['v', 'Pace swing', 0.5, 8, 0.5, 'sw'], ['count', 'Pyramids', 1, 8, 1, 'x'], ['peak', 'Fastest at', 20, 80, 5, 'inpct'], ['alt', 'Alternate direction', 0, 1, 1, 'onoff']],
    stairs: [['v', 'Start to finish swing', 0.5, 8, 0.5, 'sw'], ['steps', 'Steps', 2, 10, 1, 'x']],
    mplong: [['n', 'Marathon-pace blocks', 1, 8, 1, 'x'], ['start', 'MP stretch starts at', 0, 80, 1, 'pct', 'pct'], ['len', 'MP stretch length', 10, 90, 1, 'pct', 'pct'], ['rest', 'Easy gap between blocks', 0.5, 5, 0.5, 'km']],
    mpfinish: [['len', 'Marathon pace for the last', 10, 90, 1, 'pct', 'pct']],
    mpbuild: [['easy', 'Easy start', 5, 60, 1, 'pct', 'pct'], ['mpl', 'Marathon-pace block', 10, 70, 1, 'pct', 'pct'], ['v', 'Faster finish by', 1, 10, 0.5, 'pctvmp']],
    mpintervals: [['n', 'Marathon-pace blocks', 1, 10, 1, 'x'], ['blkLen', 'Block length', 0, 15, 0.5, 'km', 0, 'auto'], ['rest', 'Easy recovery', 0.5, 5, 0.5, 'km'],
      ['wu', 'Warm-up', 0, 10, 0.5, 'km', 'km'], ['cd', 'Cool-down', 0, 10, 0.5, 'km', 'km'], ['v', 'Warm-up/cool-down slower by', 0, 10, 0.5, 'pctv']]
  };
  /* Saved settings for these strategies use the newer distance-based layout; older saved values are dropped. */
  const RESHAPED_V5 = ['tempo', 'interval', 'ladder', 'surges', 'sandwich', 'alternating', 'fartlek', 'runwalk'];
  function params(id, sp) {
    return Object.assign({}, PARAM_DEFAULTS[id] || (LR[id] && LR[id].d) || {}, (sp && sp[id]) || {});
  }
  /* Apply the chosen unit: a position given in km becomes % of the run (or the reverse) for the engine. */
  function resolveParams(id, sp, totKm) {
    const p = params(id, sp), u = p.u === 'pct' ? 'pct' : 'km';
    (UI_DEFS[id] || []).forEach(function (d) {
      const k = d[0];
      if (d[6] === 'pct' && u === 'km' && p[k + 'Km'] != null && totKm > 0) p[k] = Math.max(1, Math.min(99, p[k + 'Km'] / totKm * 100));
      if (d[6] === 'km' && u === 'pct' && p[k + 'Pct'] != null) p[k] = Math.max(0, p[k + 'Pct'] / 100 * totKm);
    });
    return p;
  }

  function buildSegments(totalM, splitM) { return segmentsFor('', totalM, splitM, {}); }

  /* Split boundaries every splitM, plus extra cut points for walk breaks (run-walk). */
  /* Fixed-pace zones for marathon-pace templates: [startM, endM, role]. Roles: mp, fast, wu, cd, rec. */
  /* Lay out n marathon-pace blocks (with easy recoveries between) so they always fill the space exactly:
     no leftover slivers. Block length is "auto" (0) or fixed; warm-up and cool-down take whatever remains. */
  function mpBlocks(T, n, rest, blk, wu, cd) {
    const notes = [];
    n = Math.max(1, Math.round(n)); rest = Math.max(0, rest); wu = Math.max(0, wu); cd = Math.max(0, cd);
    const minBlk = 0.5, asked = n, wuAsked = wu, cdAsked = cd;
    let b = blk > 0 ? blk : 0, fixedLen = b > 0;
    if (fixedLen) {
      // Block length is fixed: warm-up stays as set, the cool-down takes whatever is left.
      while (n > 1 && wu + n * b + (n - 1) * rest > T) n--;
      if (wu + n * b + (n - 1) * rest > T) wu = Math.max(0, T - n * b - (n - 1) * rest);
      if (wu + n * b + (n - 1) * rest > T) b = Math.max(0.1, (T - wu - (n - 1) * rest) / n);
      cd = Math.max(0, T - wu - n * b - (n - 1) * rest);
      if (Math.abs(cd - cdAsked) > 0.05) notes.push('With a fixed block length the cool-down takes the rest of the run: ' + (Math.round(cd * 10) / 10) + ' km.');
    } else {
      // Block length is automatic: warm-up, cool-down and recoveries stay as set, blocks fill the rest.
      while (n > 1 && T - (n - 1) * rest - n * minBlk < 0) n--;
      const room = Math.max(0, T - (n - 1) * rest - n * minBlk);
      if (wu + cd > room) {
        const k = wu + cd > 0 ? room / (wu + cd) : 0; wu *= k; cd *= k;
        notes.push('Warm-up and cool-down were shortened to ' + (Math.round(wu * 10) / 10) + ' km and ' + (Math.round(cd * 10) / 10) + ' km to fit the blocks.');
      }
      b = (T - (n - 1) * rest - wu - cd) / n;
    }
    if (n < asked) notes.push('Only ' + n + ' block' + (n > 1 ? 's' : '') + ' fit in this distance.');
    return { n: n, blk: b, rest: rest, wu: wu, cd: cd, notes: notes };
  }

  /* Fixed-pace zones for marathon-pace templates: [startM, endM, role]. Roles: mp, fast, wu, cd, rec. */
  /* Fixed-pace zones for marathon-pace templates: [startM, endM, role]. Roles: mp, fast, wu, cd, rec. */
  function zonesFor(id, totalM, p) {
    const z = [], f = totalM / 100, notes = [];
    if (id === 'mplong') {
      // n MP blocks spread over the chosen stretch, easy gaps between them
      const a = p.start * f, L = Math.min(100 - p.start, p.len) * f / 1000;
      if (p.start + p.len > 100) notes.push('The marathon-pace stretch was shortened to end at the finish.');
      const L1 = Math.max(L, 0.1);
      const lay = mpBlocks(L1, p.n, p.rest, 0, 0, 0);
      notes.push.apply(notes, lay.notes);
      let pos = a;
      for (let i = 0; i < lay.n; i++) {
        z.push([pos, pos + lay.blk * 1000, 'mp']); pos += lay.blk * 1000;
        if (i < lay.n - 1) { z.push([pos, pos + lay.rest * 1000, 'rec']); pos += lay.rest * 1000; }
      }
      if (lay.n > 1) notes.push(lay.n + ' marathon-pace blocks of ' + (Math.round(lay.blk * 10) / 10) + ' km, ' + lay.rest + ' km easy between.');
    }
    if (id === 'mpfinish') z.push([(100 - p.len) * f, totalM, 'mp']);
    if (id === 'mpbuild') {
      z.push([p.easy * f, Math.min(100, p.easy + p.mpl) * f, 'mp']);
      if (p.easy + p.mpl < 100) z.push([(p.easy + p.mpl) * f, totalM, 'fast']);
    }
    if (id === 'mpintervals') {
      const lay = mpBlocks(totalM / 1000, p.n, p.rest, p.blkLen, p.wu, p.cd);
      notes.push.apply(notes, lay.notes);
      let pos = 0;
      if (lay.wu > 0.001) { z.push([0, lay.wu * 1000, 'wu']); pos = lay.wu * 1000; }
      for (let i = 0; i < lay.n; i++) {
        z.push([pos, pos + lay.blk * 1000, 'mp']); pos += lay.blk * 1000;
        if (i < lay.n - 1) { z.push([pos, pos + lay.rest * 1000, 'rec']); pos += lay.rest * 1000; }
      }
      if (lay.cd > 0.001) z.push([pos, totalM, 'cd']);
      notes.push(lay.n + ' marathon-pace block' + (lay.n > 1 ? 's' : '') + ' of ' + (Math.round(lay.blk * 10) / 10) + ' km' + (lay.n > 1 ? ', ' + lay.rest + ' km easy between' : '') +
        '; warm-up ' + (Math.round(lay.wu * 10) / 10) + ' km, cool-down ' + (Math.round(lay.cd * 10) / 10) + ' km.');
    }
    return { zones: z, notes: notes };
  }

  /* Exact boundaries (as fractions of the run) for settings given as positions, so the plan changes
     where the setting says, not at the nearest split. */
  function fracCuts(id, p, totalM) {
    const tot = totalM / 1000, o = [], f = function (km) { return km / tot; };
    const spread = function (a, b, n) { for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); };
    switch (id) {
      case 'negative': {
        const at = p.at / 100, h = f(p.ramp || 0) / 2;
        if (h > 0) spread(at - h, at + h, 6); else o.push(at);
        break;
      }
      case 'positive': o.push(p.from / 100); break;
      case 'fade': o.push(p.from / 100); break;
      case 'allout': { const t = p.tau / 100; o.push(t / 4, t / 2, t, 2 * t); break; }
      case 'vwave': { const q = Math.max(0.05, p.wl / 8); for (let k = q; k < tot; k += q) o.push(f(k)); break; }
      case 'desc': { const b = Math.max(0.1, p.blk); for (let k = b; k < tot; k += b) o.push(f(k)); break; }
      case 'mcmillan3': { const s = scale3(p.hold, p.race, tot); o.push(f(s[0]), 1 - f(s[1])); break; }
      case 'bank': { const a = p.len / 100, r = f(p.ramp || 0); if (r > 0) spread(a, a + r, 6); else o.push(a); break; }
      case 'longkick': spread(1 - f(Math.min(p.last, tot)), 1, 8); break;
      case 'controlled': o.push(p.first / 100); break;
      case 'getaway': o.push(f(p.len)); break;
      case 'sitkick': case 'fastfinish': o.push(1 - p.last / 100); break;
      case 'midsurge': o.push(p.at / 100 - p.len / 200, p.at / 100 + p.len / 200); break;
      case 'multisurge': surgeList(p, tot).forEach(function (s) { o.push(f(s[0]), f(s[1]), f(s[2])); }); break;
      case 'breakaway': o.push(p.at / 100, p.at / 100 + f(p.surge)); break;
      case 'track': { const L = Math.max(0.1, p.lap); o.push(f(L), 1 - f(L * p.klen)); break; }
      case 'blocks3': o.push(p.a / 100, (p.a + p.b) / 100); break;
      case 'progressive': {
        const a = p.from / 100, k = Math.round(p.steps || 0);
        o.push(a);
        if (k > 1) for (let i = 1; i < k; i++) o.push(a + (1 - a) * i / k);
        break;
      }
      case 'stairs': { const k = Math.max(2, Math.round(p.steps)); for (let i = 1; i < k; i++) o.push(i / k); break; }
      case 'pyramid': case 'pyramids': { const c = Math.max(1, Math.round(p.count || 1)); for (let i = 1; i < c; i++) o.push(i / c); break; }
      default: break;
    }
    return o;
  }
  /* Hold-back and race stretches shrink together on short runs so the middle keeps at least 20%. */
  function scale3(a, b, tot) {
    a = Math.max(0, a); b = Math.max(0, b);
    const k = a + b > 0.8 * tot ? 0.8 * tot / (a + b) : 1;
    return [a * k, b * k];
  }
  /* Repeated surges: [start km, end of surge km, end of recovery km] for each surge. */
  function surgeList(p, tot) {
    const n = Math.max(1, Math.round(p.n)), a = p.start / 100 * tot, b = Math.max(a, p.end / 100 * tot), out = [];
    const len = Math.min(p.len, tot / (2 * n)), rec = Math.max(0, p.rec);
    for (let i = 0; i < n; i++) {
      const s = n === 1 ? (a + b) / 2 - len / 2 : a + (b - len - a) * i / (n - 1);
      out.push([s, Math.min(tot, s + len), Math.min(tot, s + len + rec)]);
    }
    return out;
  }

  /* Walk breaks for the run-walk strategies by distance: [startM, endM]. */
  function walkWindows(id, p, totalM) {
    const walks = [];
    if (id !== 'runwalk' && id !== 'aidwalk') return walks;
    const every = Math.max(0.2, p.every) * 1000, first = p.first > 0 ? p.first * 1000 : every;
    const wd = Math.min(every * 0.5, p.ws / p.wp * 1000);   // metres walked per break
    const stop = totalM - Math.max(0, p.noLast || 0) * 1000;
    for (let end = first; end < totalM - 1 && end <= stop + 1e-6; end += every) {
      const start = end - wd;
      if (start > 0) walks.push([start, end]);
    }
    return walks;
  }

  function segmentsFor(id, totalM, splitM, p, extra, zonesOverride) {
    const cuts = [0, totalM];
    fracCuts(id, p, totalM).forEach(function (f) { if (f > 0 && f < 1) cuts.push(f * totalM); });
    (extra || []).forEach(function (c) { if (c > 0 && c < totalM) cuts.push(c); });
    const zones = zonesOverride || zonesFor(id, totalM, p).zones;
    zones.forEach(function (z) { cuts.push(z[0], z[1]); });
    for (let pos = splitM; pos < totalM - 0.5; pos += splitM) cuts.push(pos);
    const walks = walkWindows(id, p, totalM);
    walks.forEach(function (w) { cuts.push(w[0], w[1]); });
    cuts.sort(function (a, b) { return a - b; });
    const pts = [0];
    cuts.forEach(function (c) {
      if (c - pts[pts.length - 1] >= 0.5) pts.push(c);
      else if (c === totalM) pts[pts.length - 1] = totalM;   // nearly-equal cut: keep the exact finish
    });
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], mid = (a + b) / 2;
      const zone = zones.filter(function (z) { return mid > z[0] && mid < z[1]; })[0];
      segs.push({
        startM: a, endM: b, d: b - a,
        role: zone ? zone[2] : '',
        zonePace: zone ? zone[3] : undefined,
        incline: zone ? zone[4] : undefined,
        mult: zone ? zone[5] : undefined,
        walk: (zone && zone[2] === 'walk') || walks.some(function (w) { return mid > w[0] && mid < w[1]; })
      });
    }
    return segs;
  }

  /* Two-sided parabola through (0,a) -> slowest point (xv, peak) -> (1,b). */
  function parab(x, a, xv, peak, b) {
    return x < xv ? peak - (peak - a) * Math.pow((xv - x) / xv, 2) : peak - (peak - b) * Math.pow((x - xv) / (1 - xv), 2);
  }
  function rng(seed) {
    let t = seed * 2654435761 >>> 0;
    return function () {
      t += 0x6D2B79F5; let r = Math.imul(t ^ t >>> 15, 1 | t);
      r ^= r + Math.imul(r ^ r >>> 7, 61 | r);
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }

  /* Relative pace multipliers (<1 = faster). Rescaled later so total time = target. */
  function multipliers(id, segs, totalM, p) {
    const v = (p.v || 0) / 100, tot = totalM / 1000;
    const n = segs.length;
    const sl = id === 'multisurge' ? surgeList(p, tot) : null;
    const m3 = id === 'mcmillan3' ? scale3(p.hold, p.race, tot) : null;
    const clamp01 = function (t) { return Math.max(0, Math.min(1, t)); };
    return segs.map(function (s, i) {
      if (s.walk || s.zonePace || s.role === 'mp' || s.role === 'fast') return 0;
      if (s.mult != null) return s.mult;
      if (s.role === 'wu' || s.role === 'cd') return 1 + v;
      const x = (s.startM + s.d / 2) / totalM, km = x * tot;
      switch (id) {
        case 'negative': {
          const h = (p.ramp || 0) / tot / 2, at = p.at / 100;
          if (h > 0) return 1 + v - 2 * v * clamp01((x - (at - h)) / (2 * h));
          return x < at ? 1 + v : 1 - v;
        }
        case 'positive': {
          const a = p.from / 100;
          if (x < a) return 1 - v;
          const t = clamp01((x - a) / Math.max(1e-6, 1 - a));
          return 1 - v + 2 * v * Math.pow(t, 1 + (p.curve || 0));
        }
        case 'ushape': return parab(x, 1 - v, p.low / 100, 1 + v, 1 - v * p.endv / 100);
        case 'jshape': return parab(x, 1 - 0.2 * v, p.low / 100, 1 + v, 1 - 1.5 * v);
        case 'revj': return parab(x, 1 - 1.5 * v, p.low / 100, 1 + v, 1 - 0.2 * v);
        case 'allout': return 1 - v * Math.exp(-x / Math.max(0.01, p.tau / 100));
        case 'fade': {
          const a = p.from / 100;
          return x < a ? 1 : 1 + v * Math.pow(clamp01((x - a) / Math.max(1e-6, 1 - a)), p.curve || 1);
        }
        case 'vwave': return 1 + v * Math.sin(2 * Math.PI * km / Math.max(0.1, p.wl));
        case 'desc': {
          const b = Math.max(0.1, p.blk), nb = Math.max(1, Math.ceil(tot / b - 1e-9)), k = Math.min(nb - 1, Math.floor(km / b));
          return nb === 1 ? 1 : 1 + v / 2 - v * k / (nb - 1);
        }
        case 'blocks3': return x < p.a / 100 ? 1 + v : (x < (p.a + p.b) / 100 ? 1 : 1 - v);
        case 'mcmillan3': return km < m3[0] ? 1 + v : (km > tot - m3[1] ? 1 - v : 1);
        case 'bank': {
          const a = p.len / 100, r = (p.ramp || 0) / tot;
          if (x < a) return 1 - v;
          return r > 0 ? 1 - v + v * clamp01((x - a) / r) : 1;
        }
        case 'longkick': {
          const a = tot - Math.min(p.last, tot);
          return km < a ? 1 : 1 - v * clamp01((km - a) / Math.max(0.01, tot - a));
        }
        case 'controlled': return x < p.first / 100 ? 1 + v : 1;
        case 'getaway': return km < p.len ? 1 - v : 1;
        case 'sitkick': return x > 1 - p.last / 100 ? 1 - v : 1;
        case 'midsurge': {
          const a = p.at / 100 - p.len / 200, b = p.at / 100 + p.len / 200;
          return x >= a && x < b ? 1 - v : 1;
        }
        case 'multisurge': {
          for (let k = 0; k < sl.length; k++) {
            if (km >= sl[k][0] && km < sl[k][1]) return 1 - v;
            if (km >= sl[k][1] && km < sl[k][2]) return 1 + (p.rv || 0) / 100;
          }
          return 1;
        }
        case 'breakaway': {
          const a = p.at / 100 * tot;
          if (km < a) return 1;
          return km < a + p.surge ? 1 - v - (p.sv || 0) / 100 : 1 - v;
        }
        case 'track': {
          const L = Math.max(0.1, p.lap);
          if (km < L) return 1 - (p.fv || 0) / 100;
          if (km > tot - L * p.klen) return 1 - (p.kv || 0) / 100;
          return 1;
        }
        case 'progressive': {
          const a = p.from / 100, k = Math.round(p.steps || 0);
          if (x < a) return 1 + v;
          let t = clamp01((x - a) / Math.max(1e-6, 1 - a));
          if (k > 1) t = Math.min(k - 1, Math.floor(t * k)) / (k - 1);
          return 1 + v - 2 * v * t;
        }
        case 'fastfinish': return x > 1 - p.last / 100 ? 1 - v : 1 + v * 0.3;
        case 'pyramid': case 'pyramids': {
          const pk = Math.min(0.95, Math.max(0.05, p.peak / 100));
          const cnt = Math.max(1, Math.round(p.count || 1));
          const y = x * cnt, k = Math.min(cnt - 1, Math.floor(y)), xl = y - k;
          const tri = xl < pk ? xl / pk : (1 - xl) / (1 - pk);
          const sg = p.alt && k % 2 === 1 ? -1 : 1;
          return 1 + sg * (v - 2 * v * tri);
        }
        case 'stairs': {
          const k = Math.max(2, Math.round(p.steps));
          const step = Math.min(k - 1, Math.floor(x * k));
          return 1 + v - 2 * v * step / (k - 1);
        }
        default: return 1;
      }
    });
  }

  /* Snap a wanted block time to something followable. Returns {pace (s/km), speed (km/h)}. */
  function quantize(wantSec, distKm, treadmill, step) {
    if (treadmill) {
      const sp = distKm * 3600 / wantSec;
      let q = Math.round(sp / step) * step;
      q = Math.max(0.1, Math.round(q * 10) / 10);
      return { pace: 3600 / q, speed: q };
    }
    let pace = wantSec / distKm;
    if (step > 0) pace = Math.max(step, Math.round(pace / step) * step);
    return { pace: pace, speed: 3600 / pace };
  }

  /* ===== Structured long runs (from the long-run workout guides) =====
     A structure is a list of steps. Each step is a fixed distance (km), a fixed time (min), or an easy "fill"
     that absorbs whatever distance is left. Zone steps keep a fixed pace set from your marathon pace plus a
     zone offset; easy steps share one pace that is solved so the whole run still matches distance and goal. */
  const ZONE_DEFAULTS = { steady: 20, float: 18, sub: -8, lt: -15, hmp: -12, k10: -28, k5: -38 };
  const ZONE_LABELS = { steady: 'Steady (LT1)', float: 'Float', sub: 'Sub-threshold', lt: 'Threshold (LT2)', hmp: 'Half-marathon pace', k10: '10K pace', k5: '5K pace' };
  const ZONE_TAG = { steady: 'steady', float: 'float', mp: 'MP', fast: 'MP+', sub: 'sub-T', lt: 'threshold', hmp: 'HMP', k10: '10K', k5: '5K', hill: 'hill',
    hard: 'rep', stride: 'stride', rec: 'recovery', wu: 'warm-up', cd: 'cool-down', tempo: 'tempo', surge: 'surge' };
  const En = function (km) { return { z: 'easy', km: km }; };
  const Fl = function (w) { return { z: 'easy', fill: w === undefined ? 1 : w }; };
  const Zn = function (z, km, o) { return Object.assign({ z: z, km: km }, o || {}); };
  const Tm = function (z, min, o) { return Object.assign({ z: z, min: min }, o || {}); };
  const Jg = function (sec) { return { z: 'easy', min: sec / 60 }; };   // easy jog by time
  const times = function (n, fn) { const o = []; for (let i = 0; i < Math.max(0, Math.round(n)); i++) fn(i, o); return o; };

  const LR = {
    pfitz: { g: 'lrmp', name: 'Pfitzinger classic', blurb: 'Easy running, then one long continuous block at marathon pace, then a short cool-down. The benchmark long run for marathon readiness.',
      d: { mp: 19, cd: 2.5 }, ui: [['mp', 'Marathon-pace block', 6, 26, 1, 'km'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('mp', p.mp), En(p.cd)]; } },
    mcmillan: { g: 'lrmp', name: 'McMillan fast-finish', blurb: 'Long easy running, a marathon-pace block, with the last kilometres a touch faster than marathon pace.',
      d: { mp: 8, fast: 2, fo: -7, cd: 2 }, ui: [['mp', 'Total at marathon pace or faster', 4, 14, 1, 'km'], ['fast', 'Faster final part', 0, 4, 0.5, 'km'], ['fo', 'Final part pace', -15, 0, 1, 'off'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('mp', Math.max(0, p.mp - p.fast)), Zn('fast', p.fast, { off: p.fo }), En(p.cd)]; } },
    mpsandwich: { g: 'lrmp', name: 'Marathon-pace sandwich', blurb: 'Early marathon-pace block, a long easy stretch, then a second block on tired legs, then a cool-down.',
      d: { wu: 3, a: 7, b: 7, cd: 2 }, ui: [['wu', 'Easy start', 1, 8, 0.5, 'km'], ['a', 'First MP block', 3, 12, 1, 'km'], ['b', 'Second MP block', 3, 12, 1, 'km'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [En(p.wu), Zn('mp', p.a), Fl(), Zn('mp', p.b), En(p.cd)]; } },
    belly: { g: 'lrmp', name: 'Mid-run belly block', blurb: 'Easy running, a big marathon-pace block in the middle, then easy running to finish with good form.',
      d: { mp: 15, share: 50 }, ui: [['mp', 'Marathon-pace block', 6, 22, 1, 'km'], ['share', 'Easy km before the block', 10, 90, 5, 'pct']],
      build: function (p) { return [Fl(p.share), Zn('mp', p.mp), Fl(100 - p.share)]; } },
    broken: { g: 'lrmp', name: 'Classic broken MP reps', blurb: 'Several marathon-pace reps (like 4 × 5 km) with short easy or float recoveries. Easier on the legs than one long block.',
      d: { n: 4, blk: 5, rest: 1, fl: 0, cd: 3 }, ui: [['n', 'Reps', 2, 8, 1, 'x'], ['blk', 'Rep length', 2, 10, 0.5, 'km'], ['rest', 'Recovery', 0.5, 3, 0.5, 'km'], ['fl', 'Recovery type', 0, 1, 1, 'fl'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('mp', p.blk)); if (i < p.n - 1) o.push(p.fl ? Zn('float', p.rest) : En(p.rest)); }), [En(p.cd)]); } },
    mpladder: { g: 'lrmp', name: 'Descending MP ladder', blurb: 'Marathon-pace reps that shrink (8, 6, 4 km) with easy gaps, then a short faster finish.',
      d: { top: 8, step: 2, rungs: 3, rest: 1.5, fin: 2, cd: 2 }, ui: [['top', 'Longest rep', 3, 12, 1, 'km'], ['step', 'Shrinks by', 0.5, 4, 0.5, 'km'], ['rungs', 'Reps', 2, 5, 1, 'x'], ['rest', 'Easy gap', 0.5, 3, 0.5, 'km'], ['fin', 'HMP finish', 0, 5, 0.5, 'km'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) {
        const o = [Fl()];
        times(p.rungs, function (r) { o.push(Zn('mp', Math.max(0.5, p.top - p.step * r))); if (r < p.rungs - 1 || p.fin > 0) o.push(En(p.rest)); });
        o.push(Zn('hmp', p.fin), En(p.cd)); return o;
      } },
    micro: { g: 'lrmp', name: 'MP micro-blocks', blurb: 'Many short marathon-pace blocks (like 9 × 2 km) with 1 km easy between. Low damage, high volume.',
      d: { n: 9, blk: 2, rest: 1, cd: 2 }, ui: [['n', 'Blocks', 4, 14, 1, 'x'], ['blk', 'Block length', 1, 4, 0.5, 'km'], ['rest', 'Easy between', 0.5, 2, 0.5, 'km'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('mp', p.blk)); if (i < p.n - 1) o.push(En(p.rest)); }), [En(p.cd)]); } },
    mtm: { g: 'lrmp', name: 'Daniels M-T-M', blurb: 'Marathon pace, two threshold reps to spike lactate, then back down to marathon pace.',
      d: { a: 10, reps: 2, lt: 3, jog: 2, b: 6, cd: 3 }, ui: [['a', 'First MP block', 4, 16, 1, 'km'], ['reps', 'Threshold reps', 1, 4, 1, 'x'], ['lt', 'Threshold rep', 1, 5, 0.5, 'km'], ['jog', 'Jog between', 1, 4, 0.5, 'min'], ['b', 'Last MP block', 3, 12, 1, 'km'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('mp', p.a)].concat(times(p.reps, function (i, o) { o.push(Zn('lt', p.lt)); if (i < p.reps - 1) o.push(Jg(p.jog * 60)); }), [Zn('mp', p.b), En(p.cd)]); } },
    canova: { g: 'lrmp', name: 'Canova over/under', blurb: 'Continuous alternation: longer stretches just under marathon pace, short stretches faster. Goal pace becomes the "recovery".',
      d: { n: 5, under: 3, over: 1, up: 99, op: 104, cd: 3 }, ui: [['n', 'Pairs', 2, 8, 1, 'x'], ['under', 'Under stretch', 1, 5, 0.5, 'km'], ['over', 'Over stretch', 0.5, 3, 0.5, 'km'], ['up', 'Under speed', 95, 100, 1, 'pctmp'], ['op', 'Over speed', 101, 110, 1, 'pctmp'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('mp', p.under, { pct: p.up }), Zn('hmp', p.over, { pct: p.op })); }), [En(p.cd)]); } },
    onoff: { g: 'lrmp', name: 'On/off float', blurb: 'Marathon-pace blocks with a steady float (not a jog) between them, keeping aerobic demand high.',
      d: { n: 6, mp: 3, fl: 1, off: 18, cd: 2 }, ui: [['n', 'Cycles', 3, 10, 1, 'x'], ['mp', 'MP block', 1, 6, 0.5, 'km'], ['fl', 'Float', 0.5, 3, 0.5, 'km'], ['off', 'Float pace', 5, 35, 1, 'off'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('mp', p.mp), Zn('float', p.fl, { off: p.off })); }), [En(p.cd)]); } },
    ratchet: { g: 'lrmp', name: '1K/1K ratchet', blurb: 'Alternate 1 km at marathon pace with 1 km slower. Trains pace judgment and control.',
      d: { n: 10, km: 1, off: 25, cd: 2 }, ui: [['n', 'Pairs', 4, 14, 1, 'x'], ['km', 'Each stretch', 0.5, 2, 0.5, 'km'], ['off', 'Slower stretch', 10, 40, 1, 'off'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('mp', p.km), Zn('float', p.km, { off: p.off })); }), [En(p.cd)]); } },
    thirds: { g: 'lrmp', name: 'Thirds progression', blurb: 'Easy first third, steady middle third, marathon pace for the last third. Teaches patience early and grit late.',
      d: { st: 22 }, ui: [['st', 'Middle third pace', 10, 35, 1, 'off']],
      build: function (p, c) { const t = c.tot / 3; return [En(t), Zn('steady', t, { off: p.st }), Zn('mp', t)]; } },
    stepdown: { g: 'lrmp', name: 'Step-down cutdown', blurb: 'Pace drops every 5 km through steady and high aerobic to marathon pace, then a faster finish.',
      d: { a: 5, b: 5, c: 5, d: 3, cd: 2, o1: 30, o2: 15, o3: -12 }, ui: [['a', 'Steady stretch', 2, 8, 1, 'km'], ['o1', 'Steady pace', 15, 45, 1, 'off'], ['b', 'High aerobic stretch', 2, 8, 1, 'km'], ['o2', 'High aerobic pace', 5, 30, 1, 'off'], ['c', 'Marathon-pace stretch', 2, 10, 1, 'km'], ['d', 'Sub-threshold finish', 1, 6, 0.5, 'km'], ['o3', 'Finish pace', -25, 0, 1, 'off'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('steady', p.a, { off: p.o1 }), Zn('float', p.b, { off: p.o2 }), Zn('mp', p.c), Zn('hmp', p.d, { off: p.o3 }), En(p.cd)]; } },
    squires: { g: 'lrmp', name: 'Squires surge long run', blurb: 'Long steady running with regular short surges at half-marathon or 10K effort, then straight back to rhythm.',
      d: { n: 8, every: 2.5, start: 8, len: 2, zn: 0 }, ui: [['n', 'Surges', 3, 12, 1, 'x'], ['every', 'Every', 1.5, 4, 0.5, 'km'], ['start', 'First surge at', 3, 14, 1, 'km'], ['len', 'Surge length', 1, 4, 0.5, 'min'], ['zn', 'Surge pace', 0, 1, 1, 'z2']],
      build: function (p, c) {
        const z = p.zn ? 'k10' : 'hmp', sk = p.len * 60 / c.pace(z);
        const gap = Math.max(0.2, p.every - sk), o = [En(p.start)];
        times(p.n, function (i) { o.push(Tm(z, p.len)); o.push(i < p.n - 1 ? En(gap) : Fl()); });
        return o;
      } },

    subt: { g: 'lrot', name: 'Sub-threshold embedded long run', blurb: 'Long run with several sub-threshold reps and short jogs, keeping lactate controlled across lots of volume.',
      d: { n: 4, rep: 3, jog: 75, cd: 4 }, ui: [['n', 'Reps', 2, 6, 1, 'x'], ['rep', 'Rep length', 1.5, 5, 0.5, 'km'], ['jog', 'Jog between', 30, 120, 15, 's'], ['cd', 'Easy finish', 0, 6, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('sub', p.rep)); if (i < p.n - 1) o.push(Jg(p.jog)); }), [En(p.cd)]); } },
    bookend: { g: 'lrot', name: 'Bookend threshold sandwich', blurb: 'A threshold block early, a long easy middle, another threshold block late, then a cool-down.',
      d: { wu: 3, a: 3.5, b: 3.5, cd: 2 }, ui: [['wu', 'Easy start', 1, 6, 0.5, 'km'], ['a', 'First threshold block', 2, 6, 0.5, 'km'], ['b', 'Second threshold block', 2, 6, 0.5, 'km'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [En(p.wu), Zn('lt', p.a), Fl(), Zn('lt', p.b), En(p.cd)]; } },
    cruise: { g: 'lrot', name: 'Late-run cruise intervals', blurb: 'Lots of easy running, then threshold cruise intervals at the end on tired legs.',
      d: { n: 4, rep: 2, jog: 90, cd: 2 }, ui: [['n', 'Reps', 2, 6, 1, 'x'], ['rep', 'Rep length', 1, 4, 0.5, 'km'], ['jog', 'Jog between', 30, 150, 15, 's'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('lt', p.rep)); if (i < p.n - 1) o.push(Jg(p.jog)); }), [En(p.cd)]); } },
    tlt: { g: 'lrot', name: 'Daniels T-L-T', blurb: 'Threshold reps, a long steady bridge, then threshold reps again. Nearly 10 km of threshold work in one run.',
      d: { wu: 3, n: 3, rep: 1.6, rest: 60, cd: 2 }, ui: [['wu', 'Easy start', 1, 6, 0.5, 'km'], ['n', 'Reps per set', 2, 5, 1, 'x'], ['rep', 'Rep length', 1, 3, 0.2, 'km'], ['rest', 'Rest', 30, 120, 15, 's'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) {
        const set = function () { return times(p.n, function (i, o) { o.push(Zn('lt', p.rep)); if (i < p.n - 1) o.push(Jg(p.rest)); }); };
        return [En(p.wu)].concat(set(), [Fl()], set(), [En(p.cd)]);
      } },
    cutdown: { g: 'lrot', name: 'Multi-stage cutdown pyramid', blurb: 'Steady, then marathon pace, then half-marathon pace, then 10K pace as the blocks get shorter.',
      d: { st: 6, mp: 5, hm: 4, tk: 2, cd: 3 }, ui: [['st', 'Steady block', 2, 10, 1, 'km'], ['mp', 'Marathon-pace block', 2, 8, 1, 'km'], ['hm', 'HMP block', 1, 6, 0.5, 'km'], ['tk', '10K block', 0.5, 4, 0.5, 'km'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('steady', p.st), Zn('mp', p.mp), Zn('hmp', p.hm), Zn('k10', p.tk), En(p.cd)]; } },
    kitchen: { g: 'lrot', name: 'Kitchen sink hybrid', blurb: 'Steady running, threshold kilometres, then 400 m reps at 5K pace. Aerobic, threshold and speed in one run.',
      d: { st: 6, nt: 4, tk: 1, tj: 90, n5: 4, d5: 0.4, j5: 60, cd: 3 }, ui: [['st', 'Steady/MP block', 3, 10, 1, 'km'], ['nt', 'Threshold reps', 2, 6, 1, 'x'], ['tk', 'Threshold rep', 0.5, 2, 0.5, 'km'], ['tj', 'Threshold jog', 45, 120, 15, 's'], ['n5', '5K-pace reps', 2, 8, 1, 'x'], ['d5', '5K rep', 0.2, 1, 0.2, 'km'], ['j5', '5K jog', 30, 90, 15, 's'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) {
        return [Fl(), Zn('mp', p.st), Jg(180)].concat(
          times(p.nt, function (i, o) { o.push(Zn('lt', p.tk), Jg(p.tj)); }),
          times(p.n5, function (i, o) { o.push(Zn('k5', p.d5)); if (i < p.n5 - 1) o.push(Jg(p.j5)); }), [En(p.cd)]);
      } },
    wave: { g: 'lrot', name: 'Alternating wave', blurb: 'Continuous waves of half-marathon pace and steady running, with no slow jog. Spikes lactate then clears it.',
      d: { sets: 3, hmp: 2, st: 3, cd: 3 }, ui: [['sets', 'Waves', 2, 6, 1, 'x'], ['hmp', 'HMP stretch', 1, 4, 0.5, 'km'], ['st', 'Steady stretch', 1, 5, 0.5, 'km'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.sets, function (i, o) { o.push(Zn('hmp', p.hmp), Zn('steady', p.st)); }), [En(p.cd)]); } },
    michigan: { g: 'lrot', name: 'Road Michigan', blurb: 'A race-simulation run: surges at HMP, 10K and 5K effort separated by steady floats.',
      d: { h: 3, gap: 2.5, a: 2, b: 1.5, c: 1, cd: 3 }, ui: [['h', 'HMP surge', 1, 5, 0.5, 'km'], ['gap', 'Steady float', 1, 4, 0.5, 'km'], ['a', '10–15K surge', 1, 4, 0.5, 'km'], ['b', '10K surge', 0.5, 3, 0.5, 'km'], ['c', '5K surge', 0.5, 2, 0.5, 'km'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('hmp', p.h), Zn('steady', p.gap), Zn('k10', p.a, { add: 5 }), Zn('steady', p.gap), Zn('k10', p.b), Zn('steady', p.gap), Zn('k5', p.c), En(p.cd)]; } },
    rhythm: { g: 'lrot', name: '1/4 rhythm disrupter', blurb: 'Time-based fartlek: 1 minute fast, 4 minutes steady, repeated. The fast minute breaks rhythm; the steady float settles you back.',
      d: { n: 10, on: 1, off: 4, fo: 15, cd: 3 }, ui: [['n', 'Cycles', 4, 14, 1, 'x'], ['on', 'Fast', 0.5, 3, 0.5, 'min'], ['off', 'Steady', 2, 8, 1, 'min'], ['fo', 'Steady pace', 5, 30, 1, 'off'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Tm('k10', p.on), Tm('float', p.off, { off: p.fo })); }), [En(p.cd)]); } },
    deek: { g: 'lrot', name: 'Deek 5-on / 5-off', blurb: 'Time-based fartlek: 5 minutes near marathon-to-half-marathon effort, 5 minutes easy-moderate, repeated.',
      d: { n: 6, on: 5, off: 5, so: -6, cd: 3 }, ui: [['n', 'Cycles', 3, 10, 1, 'x'], ['on', 'On', 2, 8, 1, 'min'], ['off', 'Off (easy)', 2, 8, 1, 'min'], ['so', 'On pace', -15, 0, 1, 'off'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Tm('hmp', p.on, { off: p.so }), { z: 'easy', min: p.off }); }), [En(p.cd)]); } },
    kenyan: { g: 'lrot', name: 'Kenyan ladder fartlek', blurb: 'Time-based ladder of 1-2-3-2-1 minutes fast, each followed by an equal float.',
      d: { sets: 2, peak: 3, on: -18, cd: 4 }, ui: [['sets', 'Sets', 1, 4, 1, 'x'], ['peak', 'Longest rep', 2, 5, 1, 'min'], ['on', 'Fast pace', -30, -5, 1, 'off'], ['cd', 'Cool-down', 0, 6, 0.5, 'km']],
      build: function (p) {
        const reps = []; for (let k = 1; k <= p.peak; k++) reps.push(k); for (let k = p.peak - 1; k >= 1; k--) reps.push(k);
        return [Fl()].concat(times(p.sets, function (i, o) { reps.forEach(function (m) { o.push(Tm('hmp', m, { off: p.on }), Tm('float', m)); }); }), [En(p.cd)]);
      } },
    mona: { g: 'lrot', name: 'Double Mona fartlek', blurb: 'Late-run Mona fartlek sets (2×90 s, 4×60 s, 4×30 s, 4×15 s fast, equal float) done twice on tired legs.',
      d: { sets: 2, jog: 5, cd: 2 }, ui: [['sets', 'Mona sets', 1, 3, 1, 'x'], ['jog', 'Jog between sets', 2, 8, 1, 'min'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) {
        const pat = [[2, 90], [4, 60], [4, 30], [4, 15]], o = [Fl()];
        times(p.sets, function (i) {
          pat.forEach(function (q) { times(q[0], function () { o.push(Tm('k10', q[1] / 60), Tm('float', q[1] / 60)); }); });
          if (i < p.sets - 1) o.push(Jg(p.jog * 60));
        });
        o.push(En(p.cd)); return o;
      } },
    hmpdest: { g: 'lrot', name: 'HMP destroyer', blurb: 'The half-marathon predictor: 2 × 5 km (or 3 × 3.2 km) at half-marathon pace with easy jogs between.',
      d: { n: 2, rep: 5, rest: 1, cd: 4 }, ui: [['n', 'Reps', 2, 4, 1, 'x'], ['rep', 'Rep length', 2, 6, 0.2, 'km'], ['rest', 'Easy jog', 0.5, 2, 0.5, 'km'], ['cd', 'Cool-down', 0, 6, 0.5, 'km']],
      build: function (p) { return [Fl()].concat(times(p.n, function (i, o) { o.push(Zn('hmp', p.rep)); if (i < p.n - 1) o.push(En(p.rest)); }), [En(p.cd)]); } },
    hmpfinish: { g: 'lrot', name: 'Fast-finish sub-threshold grind', blurb: 'Lots of easy running, then a continuous half-marathon-pace block when glycogen is low.',
      d: { blk: 5, cd: 2 }, ui: [['blk', 'HMP block', 3, 8, 0.5, 'km'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl(), Zn('hmp', p.blk), En(p.cd)]; } },
    hillthr: { g: 'lrot', name: 'Hill-to-threshold', blurb: 'Short steep hill reps at 5K effort, then straight into a flat threshold block on tired legs. On a treadmill the reps use incline.',
      d: { n: 7, sec: 45, jog: 75, incl: 8, thr: 4, cd: 3 }, ui: [['n', 'Hill reps', 4, 10, 1, 'x'], ['sec', 'Rep length', 30, 90, 5, 's'], ['jog', 'Jog down', 45, 120, 15, 's'], ['incl', 'Hill incline', 2, 15, 0.5, 'pcti'], ['thr', 'Threshold block', 2, 6, 0.5, 'km'], ['cd', 'Cool-down', 0, 5, 0.5, 'km']],
      build: function (p) {
        return [Fl()].concat(times(p.n, function (i, o) { o.push(Tm('k5', p.sec / 60, { role: 'hill', incline: p.incl })); if (i < p.n - 1) o.push(Jg(p.jog)); }), [Jg(180), Zn('lt', p.thr), En(p.cd)]);
      } },
    lydiard: { g: 'lrot', name: 'Lydiard hill circuit', blurb: 'Easy start, a long block of hill surges for strength, then steady flat running to flush the legs out.',
      d: { mins: 28, incl: 5, st: 11, cd: 2 }, ui: [['mins', 'Hill circuit', 15, 40, 1, 'min'], ['incl', 'Hill incline', 2, 12, 0.5, 'pcti'], ['st', 'Steady flat', 5, 15, 1, 'km'], ['cd', 'Cool-down', 0, 4, 0.5, 'km']],
      build: function (p) { return [Fl(), Tm('lt', p.mins, { role: 'hill', incline: p.incl }), Zn('steady', p.st), En(p.cd)]; } }
  };
  const LR_IDS = Object.keys(LR);
  LR_IDS.forEach(function (id) {
    STRATEGIES.push({ id: id, group: LR[id].g, mp: true, name: LR[id].name, blurb: LR[id].blurb });
  });
  const LR_UI = {};
  LR_IDS.forEach(function (id) {
    LR_UI[id] = LR[id].ui;
    UI_DEFS[id] = LR[id].ui.map(function (u) { return [u[0], u[1], u[2], u[3], u[4], u[5], u[5] === 'km' ? 'km' : 0]; });
  });

  function lrLayout(id, p, cfg, totalM) {
    const mp = cfg.mp > 0 ? cfg.mp : 330, zo = Object.assign({}, ZONE_DEFAULTS, cfg.zoneOff || {});
    const tot = totalM / 1000, notes = [];
    const paceOf = function (s) {
      if (s.pct) return mp * 100 / s.pct;
      const o = s.off != null ? s.off : (s.z === 'easy' ? 0 : (zo[s.z] || 0));
      return mp + o + (s.add || 0);
    };
    const ctx = { tot: tot, mp: mp, zo: zo, pace: function (z, o) { return paceOf(Object.assign({ z: z }, o || {})); } };
    const steps = LR[id].build(p, ctx).filter(function (s) { return s && s.fill !== 0 && s.km !== 0 && s.min !== 0; });
    let base = cfg.T / tot, dist = [], scaled = 1;
    for (let it = 0; it < 30; it++) {
      dist = steps.map(function (s) { return s.fill != null ? null : (s.km != null ? s.km : s.min * 60 / (s.z === 'easy' ? base : paceOf(s))); });
      let fixedSum = 0, fillW = 0;
      steps.forEach(function (s, i) { if (s.fill != null) fillW += s.fill; else fixedSum += dist[i]; });
      scaled = 1;
      if (fillW > 0) {
        let room = tot - fixedSum;
        if (room < 0.04 * tot) { scaled = 0.96 * tot / fixedSum; room = 0.04 * tot; }
        steps.forEach(function (s, i) { dist[i] = s.fill != null ? room * s.fill / fillW : dist[i] * scaled; });
      } else {
        scaled = fixedSum > 0 ? tot / fixedSum : 1;
        dist = dist.map(function (d) { return d * scaled; });
      }
      let fixedTime = 0, easyD = 0;
      steps.forEach(function (s, i) { if (s.z === 'easy') easyD += dist[i]; else fixedTime += dist[i] * paceOf(s); });
      const nb = easyD > 1e-6 ? (cfg.T - fixedTime) / easyD : base;
      if (!(nb > 0)) break;
      const done = Math.abs(nb - base) < 0.005;
      base = nb;
      if (done) break;
    }
    if (Math.abs(scaled - 1) > 0.005) notes.push('This structure is longer than your run, so every step was scaled to ' + Math.round(scaled * 100) + '% to fit.');
    const zones = []; let cum = 0;
    steps.forEach(function (s, i) {
      const a = cum * 1000; cum += dist[i];
      const b = i === steps.length - 1 ? totalM : cum * 1000;
      zones.push([a, b, s.role || s.z, s.z === 'easy' ? undefined : paceOf(s), s.incline]);
    });
    return { zones: zones, notes: notes };
  }

  /* ===== Structured workouts (distance and time based) =====
     Steps: { km | min | fill (weight), m (pace multiplier, rescaled with the rest of the run) or abs (fixed
     pace in s/km), role }. Fill steps share whatever distance is left. The constant-pace parts are solved so
     the whole run still matches the distance and goal time. */
  const Rk = function (km, m, role) { return { km: km, m: m, role: role }; };
  const Rt = function (min, m, role) { return { min: min, m: m, role: role }; };
  const Rf = function (w, m, role) { return { fill: w, m: m, role: role }; };
  const Ab = function (min, pace, role) { return { min: min, abs: pace, role: role }; };
  const repeat = function (n, fn) { const o = []; for (let i = 0; i < Math.max(0, Math.round(n)); i++) fn(i, o); return o; };
  const RW = {
    strides: function (p) {
      const o = [Rf(1, 1, 'steady')];
      repeat(p.n, function (i) {
        o.push(Ab(p.sec / 60, p.sp, 'stride'));
        if (i < Math.round(p.n) - 1 || p.last) o.push(Ab(p.rec / 60, p.rp, 'rec'));
      });
      if (p.cd > 0) o.push(Rk(p.cd, 1, 'steady'));
      return o;
    },
    tempo: function (p) {
      const v = p.v / 100, e = 1 + v / 2, h = 1 - v / 2, pr = (p.prog || 0) / 100;
      const o = [Rk(p.wu, e, 'wu')];
      if (pr > 0) for (let k = 0; k < 4; k++) o.push(Rf(1, h * (1 + pr * (1.5 - k) / 3), 'tempo'));
      else o.push(Rf(1, h, 'tempo'));
      o.push(Rk(p.cd, e, 'cd'));
      return o;
    },
    interval: function (p, c) {
      const v = p.v / 100, e = 1 + v / 2, h = 1 - v / 2, rm = e * (1 + (p.rv || 0) / 100);
      const repKm = p.repSec > 0 ? p.repSec / (c.base * h) : p.rep, recKm = p.recSec > 0 ? p.recSec / (c.base * rm) : p.rec;
      let n = Math.round(p.n);
      if (n <= 0) n = Math.max(1, Math.floor((c.tot - p.wu - p.cd + recKm) / (repKm + recKm)));
      const o = [Rk(p.wu, e, 'wu')];
      if (!p.extra) o.push(Rf(1, e, 'wu'));
      repeat(n, function (i) {
        o.push(p.repSec > 0 ? Rt(p.repSec / 60, h, 'hard') : Rk(p.rep, h, 'hard'));
        if (i < n - 1) o.push(p.recSec > 0 ? Rt(p.recSec / 60, rm, 'rec') : Rk(p.rec, rm, 'rec'));
      });
      o.push(Rk(p.cd, e, 'cd'));
      if (p.extra) o.push(Rf(1, e, 'cd'));
      return o;
    },
    ladder: function (p) {
      const v = p.v / 100, e = 1 + v / 2, h = 1 - v / 2, rungs = [];
      for (let k = 1; k <= p.rungs; k++) rungs.push(k * p.step);
      if (p.down) for (let k = p.rungs - 1; k >= 1; k--) rungs.push(k * p.step);
      const top = p.rungs * p.step, sh = (p.sh || 0) / 100;
      const o = [Rk(p.wu, e, 'wu')];
      if (!p.extra) o.push(Rf(1, e, 'wu'));
      const sets = Math.max(1, Math.round(p.sets));
      for (let s = 0; s < sets; s++) {
        rungs.forEach(function (L, i) {
          o.push(Rk(L, h * (1 - sh * (1 - L / top)), 'hard'));
          if (!(s === sets - 1 && i === rungs.length - 1)) o.push(Rk(p.rec, e, 'rec'));
        });
      }
      o.push(Rk(p.cd, e, 'cd'));
      if (p.extra) o.push(Rf(1, e, 'cd'));
      return o;
    },
    alternating: function (p, c) {
      const v = p.v / 100, o = [Rk(p.wu, 1 + v, 'wu')];
      const k = Math.max(1, Math.floor((c.tot - p.wu - p.cd) / (p.on + p.off)));
      repeat(k, function () { o.push(Rk(p.on, 1 - v, 'hard'), Rk(p.off, 1 + v, 'easy')); });
      o.push(Rf(1, 1 + v, 'easy'), Rk(p.cd, 1 + v, 'cd'));
      return o;
    },
    fartlek: function (p, c) {
      const v = p.v / 100, R = rng(p.seed), o = [Rk(p.wu, 1 + v * 0.6, 'wu')];
      let left = c.tot - p.wu - p.cd, surge = true;
      while (left > 0.15) {
        const L = Math.min(left, (surge ? p.on : p.off) * (0.5 + R()));
        o.push(Rk(L, surge ? 1 - v * (0.5 + 0.5 * R()) : 1 + v * 0.6, surge ? 'surge' : 'easy'));
        left -= L; surge = !surge;
      }
      o.push(Rf(1, 1 + v * 0.6, 'easy'), Rk(p.cd, 1 + v * 0.6, 'cd'));
      return o;
    },
    surges: function (p, c) {
      const v = p.v / 100, sKm = p.lenSec > 0 ? p.lenSec / (c.base * (1 - v)) : p.len;
      const every = Math.max(sKm + 0.1, p.every), k = Math.max(0, Math.floor((c.tot - p.start - p.end) / every));
      const o = [Rk(p.start, 1, 'steady')];
      repeat(k, function () { o.push(Rk(every - sKm, 1, 'steady'), p.lenSec > 0 ? Rt(p.lenSec / 60, 1 - v, 'surge') : Rk(sKm, 1 - v, 'surge')); });
      o.push(Rf(1, 1, 'steady'));
      return o;
    },
    sandwich: function (p) {
      const v = p.v / 100, e = 1 + v / 2, h = 1 - v / 2, x = Math.round(p.extra);
      const o = [Rk(p.wu, e, 'wu')];
      if (x === 0) o.push(Rf(1, e, 'wu'));
      o.push(Rk(p.a, h, 'tempo'), Rk(p.mid, e, 'easy'));
      if (x === 1) o.push(Rf(1, e, 'easy'));
      o.push(Rk(p.b, h, 'tempo'), Rk(p.cd, e, 'cd'));
      if (x === 2) o.push(Rf(1, e, 'cd'));
      return o;
    },
    runwalkT: function (p, c) {
      const runKm = p.run * 60 / c.base, walkKm = p.walk * 60 / p.wp, firstKm = p.first > 0 ? p.first * 60 / c.base : runKm;
      const k = Math.max(0, Math.floor((c.tot - firstKm + runKm) / (runKm + walkKm)));
      const o = [];
      repeat(k, function (i) {
        o.push(Rt(i === 0 && p.first > 0 ? p.first : p.run, 1, 'run'));
        o.push(Ab(p.walk, p.wp, 'walk'));
      });
      o.push(Rf(1, 1, 'run'));
      return o;
    }
  };
  const RW_IDS = Object.keys(RW);

  function rwLayout(id, p, cfg, totalM) {
    const tot = totalM / 1000, notes = [];
    let base = cfg.T / tot, steps = [], dist = [], scaled = 1;
    for (let it = 0; it < 30; it++) {
      steps = RW[id](p, { tot: tot, base: base }).filter(function (s) { return s && s.fill !== 0 && !(s.km <= 0) && !(s.min <= 0); });
      const paceOf = function (s) { return s.abs || base * (s.m || 1); };
      dist = steps.map(function (s) { return s.fill != null ? null : (s.km != null ? s.km : s.min * 60 / paceOf(s)); });
      let fixedSum = 0, fillW = 0;
      steps.forEach(function (s, i) { if (s.fill != null) fillW += s.fill; else fixedSum += dist[i]; });
      scaled = 1;
      if (fillW > 0) {
        let room = tot - fixedSum;
        if (room < 0) { scaled = tot / fixedSum; room = 0; }
        steps.forEach(function (s, i) { dist[i] = s.fill != null ? room * s.fill / fillW : dist[i] * scaled; });
      } else {
        scaled = fixedSum > 0 ? tot / fixedSum : 1;
        dist = dist.map(function (d) { return d * scaled; });
      }
      let fixedTime = 0, relW = 0;
      steps.forEach(function (s, i) { if (s.abs) fixedTime += dist[i] * s.abs; else relW += dist[i] * (s.m || 1); });
      const nb = relW > 1e-9 ? (cfg.T - fixedTime) / relW : base;
      if (!(nb > 0)) break;
      const done = Math.abs(nb - base) < 0.002;
      base = nb;
      if (done) break;
    }
    if (scaled < 0.995) notes.push('The structure is longer than your run, so every part was scaled to ' + Math.round(scaled * 100) + '% to fit.');
    const zones = []; let cum = 0;
    steps.forEach(function (s, i) {
      if (dist[i] <= 1e-6) return;
      const a = cum * 1000; cum += dist[i];
      zones.push([a, cum * 1000, s.role, s.abs || undefined, undefined, s.abs ? undefined : (s.m || 1)]);
    });
    if (zones.length) zones[zones.length - 1][1] = totalM;
    return { zones: zones, notes: notes };
  }

  /*
   cfg: { km, T (target s), treadmill, round, paceStep (s), speedStep (km/h), group (km, 0 = each split),
          comp, splitM (m), sp (per-strategy params), firstSlow (s/km, first km), kick (s/km, last km) }
  */
  function plan(id, cfg) {
    const p = resolveParams(id, cfg.sp, cfg.km);
    const mp = cfg.mp > 0 ? cfg.mp : 330;
    const totalM = Math.round(cfg.km * 1000);
    const win0 = Math.min(1000, totalM / 3);
    const lr = LR[id] ? lrLayout(id, p, cfg, totalM) : (RW[id] ? rwLayout(id, p, cfg, totalM) : null);
    const segs = segmentsFor(id, totalM, cfg.splitM, p, [cfg.firstSlow ? win0 : 0, cfg.kick ? totalM - win0 : 0], lr && lr.zones);
    const m = multipliers(id, segs, totalM, p);
    segs.forEach(function (s) {
      if (s.zonePace) s.fixedPace = s.zonePace;
      else if (s.walk) s.fixedPace = p.wp;
      else if (s.role === 'mp') s.fixedPace = mp;
      else if (s.role === 'fast') s.fixedPace = mp * (1 - p.v / 100);
    });

    // Optional race adjustments: easier first km, faster last km (in s/km on top of the profile).
    const win = Math.min(1000, totalM / 3);
    let add = segs.map(function (s) {
      const mid = s.startM + s.d / 2;
      let a = 0;
      if (s.fixedPace) return s.fixedPace;   // walk breaks and marathon-pace zones keep their own pace
      if (cfg.firstSlow && mid < win) a += cfg.firstSlow;
      if (cfg.kick && mid > totalM - win) a -= cfg.kick;
      return a;
    });
    let num = cfg.T, den = 0;
    segs.forEach(function (s, i) { num -= s.d / 1000 * add[i]; den += s.d / 1000 * m[i]; });
    if (num < 0.3 * cfg.T) {
      add = segs.map(function (s) { return s.fixedPace || 0; });
      num = cfg.T; segs.forEach(function (s, i) { num -= s.d / 1000 * add[i]; });
    }
    const base = Math.max(num, 1) / Math.max(den, 1e-9);
    segs.forEach(function (s, i) { s.idealT = (base * m[i] + add[i]) * s.d / 1000; });

    const step = cfg.treadmill ? (cfg.round ? cfg.speedStep : 0.1) : (cfg.round ? cfg.paceStep : 0);
    const groupM = cfg.round && cfg.group > 0 ? cfg.group * 1000 : 0;

    // Blocks: consecutive splits that hold one pace (every split, or splits whose midpoint is in the same group window).
    const blocks = [];
    segs.forEach(function (s) {
      let key = groupM ? Math.floor((s.startM + s.d / 2) / groupM) : blocks.length;
      if (s.fixedPace) key = 'f' + blocks.length;   // fixed-pace zones never merge with the rest
      const last = blocks[blocks.length - 1];
      if (last && last.key === key) last.segs.push(s); else blocks.push({ key: key, segs: [s] });
    });

    let carry = 0, cum = 0;
    blocks.forEach(function (b) {
      let dist = 0, t = 0;
      b.segs.forEach(function (s) { dist += s.d / 1000; t += s.idealT; });
      const fixed = b.segs[0].fixedPace;
      const want = t + (cfg.comp && !fixed ? carry : 0);
      const q = quantize(want, dist, cfg.treadmill, fixed ? (cfg.treadmill ? 0.1 : 0) : step);   // fixed pace is never rounded beyond the belt's own grid
      carry = fixed ? carry + (want - q.pace * dist) : want - q.pace * dist;
      b.segs.forEach(function (s) {
        s.pace = q.pace; s.speed = q.speed;
        s.fx = !!s.fixedPace;
        delete s.fixedPace;
        s.time = q.pace * s.d / 1000;
        s.startT = cum;
        cum += s.time;
        s.cum = cum;
        s.bank = cum - cfg.T * s.endM / totalM;   // + behind even pace, − ahead
      });
    });
    const paces = segs.filter(function (s) { return !s.walk; }).map(function (s) { return s.pace; });
    const res = {
      id: id, params: p, segs: segs, totalM: totalM, T: cfg.T, finish: cum, diff: cum - cfg.T,
      avgPace: cum / (totalM / 1000),
      fastest: Math.min.apply(null, paces), slowest: Math.max.apply(null, paces)
    };
    res.base = base;
    const w = [];
    if (MP_IDS.indexOf(id) >= 0 || LR[id]) {
      const q = function (x) { return fmtT(x) + ' /km'; };
      if (num <= 0 || base < mp - 0.5) w.push('To hit your goal, the easy parts would need ' + q(base) + ', faster than your marathon pace (' + q(mp) + '). Raise the goal time, shorten the marathon-pace part, or slow your marathon pace.');
      else if (base > mp * 1.6) w.push('The easy parts would be very slow (' + q(base) + ') next to your marathon pace (' + q(mp) + '). Check the goal time and marathon pace.');
    }
    res.warn = w;
    res.notes = lr ? lr.notes.slice() : (MP_IDS.indexOf(id) >= 0 ? zonesFor(id, totalM, p).notes : []);
    if (RW[id] && (num <= 0 || !(base > 0))) w.push('The fixed-pace parts (strides, recoveries or walk breaks) take longer than your goal time allows. Shorten them or raise the goal time.');
    if ((id === 'strides' || id === 'runwalkT') && base > 0) res.notes.push('Steady running at ' + fmtT(base) + ' /km.');
    if (LR[id]) { const off = Math.round(base - mp); res.notes.push('Easy parts run at ' + fmtT(base) + ' /km (MP' + (off >= 0 ? '+' : '\u2212') + Math.abs(off) + ' s/km).'); }
    res.half1 = timeAt(res, totalM / 2);
    res.half2 = cum - res.half1;
    return res;
  }

  /* Elapsed time when reaching distance M (metres). Pace is constant inside a split. */
  function timeAt(res, M) {
    for (let i = 0; i < res.segs.length; i++) {
      const s = res.segs[i];
      if (M <= s.endM + 1e-9) return s.startT + (M - s.startM) / 1000 * s.pace;
    }
    return res.finish;
  }

  /* Distance covered at time t (inverse of timeAt). */
  function distAt(res, t) {
    for (let i = 0; i < res.segs.length; i++) {
      const s = res.segs[i];
      if (t <= s.cum + 1e-9) return s.startM + (t - s.startT) / s.pace * 1000;
    }
    return res.totalM;
  }
  function windowRow(res, a, b) {
    const t0 = timeAt(res, a), t1 = timeAt(res, b), t = t1 - t0;
    const inside = res.segs.filter(function (s) { return s.endM > a + 1e-6 && s.startM < b - 1e-6; });
    const kinds = {};
    inside.forEach(function (s) { kinds[s.pace.toFixed(4)] = 1; });
    return {
      startM: a, endM: b, d: b - a, time: t, cum: t1, startT: t0,
      pace: t / ((b - a) / 1000), speed: (b - a) / 1000 / t * 3600,
      mixed: Object.keys(kinds).length > 1,
      walk: inside.some(function (s) { return s.walk; }),
      bank: t1 - res.T * b / res.totalM
    };
  }
  /* Table rows for any window length (selected split, 1 km, 5 km, custom): time, average pace, elapsed, vs even. */
  function windows(res, lenM) {
    const rows = [];
    lenM = Math.max(10, lenM);
    for (let a = 0; a < res.totalM - 0.5; a += lenM) rows.push(windowRow(res, a, Math.min(a + lenM, res.totalM)));
    return rows;
  }
  /* Table rows by running time: one row every `sec` seconds, the last row ends at the finish. */
  function windowsByTime(res, sec) {
    const rows = [];
    sec = Math.max(10, sec);
    let a = 0;
    for (let t = sec; ; t += sec) {
      const end = t >= res.finish - 0.5;
      const b = end ? res.totalM : distAt(res, t);
      if (b > a + 1e-6) rows.push(windowRow(res, a, b));
      a = b;
      if (end) break;
    }
    return rows;
  }

  /* ===== Training zones =====
     Pace zones come from a recent race through one of several published models; heart-rate zones come
     from LTHR through one of several published zone systems. Each part of a plan gets a pace zone (from
     its pace) and an expected heart rate (from its speed relative to threshold speed, using the
     80/20 Endurance pairing of pace and heart-rate zones), which is then placed in the chosen HR zones. */
  const vo2At = function (v) { return -4.6 + 0.182258 * v + 0.000104 * v * v; };          // v in m/min
  const pctMax = function (min) { return 0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min); };
  const velFor = function (vo) { const a = 0.000104, b = 0.182258, c = -4.6 - vo; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); };
  function vdot(m, sec) { const t = sec / 60; return vo2At(m / t) / pctMax(t); }
  function predictTime(m, V) {
    let lo = m / 1000 * 100, hi = m / 1000 * 1500;
    for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (vdot(m, mid) > V) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  const camF = function (x) { return 13.49681 - 0.000030363 * x + 835.7114 / Math.pow(x, 0.7905); };
  /* Race-time predictors: (raceM, raceSec, targetM) → seconds. */
  const PRED = {
    vdot: function (m, s, D) { return predictTime(D, vdot(m, s)); },
    riegel: function (m, s, D) { return s * Math.pow(D / m, 1.06); },
    cameron: function (m, s, D) { return s * (D / m) * (camF(m) / camF(D)); }
  };
  /* Pace (s/km) of a race lasting `sec` seconds under a predictor. */
  function paceForDuration(pred, m, s, sec) {
    let lo = 50, hi = 400000;
    for (let i = 0; i < 70; i++) { const mid = Math.sqrt(lo * hi); if (pred(m, s, mid) < sec) lo = mid; else hi = mid; }
    const D = Math.sqrt(lo * hi);
    return sec / (D / 1000);
  }
  /* Canonical intensity tags, slow to fast. "Best estimate" averages every model's zone per tag. */
  const PACE_TAGS = ['rec', 'easy', 'steady', 'mp', 'hmp', 'thr', 'cv', 'int', 'rep'];
  const TAG_INFO = {
    rec: ['Rec', 'Recovery'], easy: ['E', 'Easy'], steady: ['S', 'Steady / long run'], mp: ['M', 'Marathon pace'],
    hmp: ['HM', 'Half-marathon pace'], thr: ['T', 'Threshold'], cv: ['CV', 'Critical velocity / 10K'],
    int: ['I', 'Interval (VO2max)'], rep: ['R', 'Repetition / speed']
  };
  const Z = function (code, name, tag, fast, slow) { return { code: code, name: name, tag: tag, fast: fast, slow: slow }; };
  const band = function (p, s) { return [p - s, p + s]; };
  /* Each builder gets the race and returns { zones (any order), tp (threshold pace), preds, note }. */
  const PACE_MODELS = {
    vdot: { name: 'Jack Daniels VDOT', build: function (m, s) {
      const V = vdot(m, s), P = function (f) { return 60000 / velFor(f * V); };
      const mp = PRED.vdot(m, s, 42195) / 42.195, tp = 60000 / velFor(V * pctMax(60)), rp = PRED.vdot(m, s, 1609.34) / 1.60934;
      return { V: V, tp: tp, note: 'VDOT ' + V.toFixed(1) + '. E is 59–74% of VO2max, T the pace you could race for an hour, I 95–100% of VO2max, R about mile race pace.',
        zones: [Z('Rec', 'Recovery', 'rec', P(0.59), Infinity), Z('E', 'Easy / long', 'easy', P(0.74), P(0.59)), Z('M', 'Marathon', 'mp', mp - 3, mp + 3),
          Z('T', 'Threshold', 'thr', tp - 3, tp + 3), Z('I', 'Interval', 'int', P(1.0), P(0.95)), Z('R', 'Repetition', 'rep', rp * 0.97, rp * 1.01)] };
    } },
    mcmillan: { name: 'McMillan', build: function (m, s) {
      const pr = PRED.vdot, D = function (min) { return paceForDuration(pr, m, s, min * 60); }, p5 = pr(m, s, 5000) / 5;
      return { tp: D(60), note: 'Endurance paces are ratios of your 5K pace taken from McMillan calculator output; stamina and speed zones use McMillan\'s race-duration equivalents (e.g. steady state = 1:15–2:30 race pace).',
        zones: [Z('Rec', 'Recovery jog', 'rec', p5 * 1.375, Infinity), Z('E/L', 'Easy / long run', 'easy', p5 * 1.23, p5 * 1.375),
          Z('SS', 'Steady state', 'steady', D(75), D(150)), Z('Tmp', 'Tempo', 'thr', D(40), D(75)), Z('CI', 'Tempo / cruise intervals', 'cv', D(25), D(45)),
          Z('Spd', 'Speed (VO2max)', 'int', D(5), D(25)), Z('Spr', 'Sprint (anaerobic)', 'rep', D(2), D(8))] };
    } },
    tinman: { name: 'Tinman (Schwartz)', build: function (m, s) {
      const V = vdot(m, s), cv = velFor(0.9 * V), P = function (f) { return 60000 / (f * cv); };
      return { tp: paceForDuration(PRED.vdot, m, s, 3600), note: 'Critical velocity (CV) is 90% of VO2max, about your 30–35 minute race pace. Other paces are shares of CV speed (easy 65–75% of vVO2max, tempo 90%, threshold 95%). Schwartz\'s own calculator is unpublished, so these are close estimates.',
        zones: [Z('Rec', 'Recovery', 'rec', P(0.71), Infinity), Z('E', 'Easy', 'easy', P(0.81), P(0.71)), Z('Mod', 'Moderate', 'steady', P(0.84), P(0.81)),
          Z('ET', 'Easy tempo', 'mp', P(0.865), P(0.84)), Z('Tmp', 'Tempo', 'hmp', P(0.91), P(0.89)), Z('Thr', 'Threshold', 'thr', P(0.96), P(0.94)),
          Z('CV', 'Critical velocity', 'cv', P(1.015), P(0.985)), Z('VO2', '5K–3K (VO2max)', 'int', P(1.10), P(1.04)), Z('Rep', 'Repetition', 'rep', P(1.2), P(1.12))] };
    } },
    hansons: { name: 'Hansons', build: function (m, s) {
      const pr = PRED.vdot, mp = pr(m, s, 42195) / 42.195, p5 = pr(m, s, 5000) / 5, p10 = pr(m, s, 10000) / 10;
      return { tp: paceForDuration(pr, m, s, 3600), note: 'Anchored on marathon pace from your race (Daniels equivalents): easy 1–2 min/mile slower than MP, long runs about 40–50 s/mile slower, tempo at MP, strength 10 s/mile faster than MP, speed at 10K to 5K pace.',
        zones: [Z('Rec', 'Recovery', 'rec', mp + 75, Infinity), Z('E', 'Easy', 'easy', mp + 37, mp + 75), Z('L', 'Long run', 'steady', mp + 25, mp + 31),
          Z('Tmp', 'Tempo (MP)', 'mp', mp - 3, mp + 3), Z('Str', 'Strength', 'hmp', mp - 9, mp - 3), Z('Spd', 'Speed (10K–5K)', 'int', p5, p10),
          Z('R', 'Faster than 5K', 'rep', p5 * 0.93, p5 * 0.97)] };
    } },
    riegel: { name: 'Riegel', build: function (m, s) { return racePaceZones(PRED.riegel, m, s, 'Riegel\'s formula T2 = T1 × (D2/D1)^1.06 gives race-equivalent paces; easy runs are 12–30% slower than marathon pace.'); } },
    cameron: { name: 'Cameron', build: function (m, s) { return racePaceZones(PRED.cameron, m, s, 'Dave Cameron\'s formula (fitted to world records) gives race-equivalent paces; easy runs are 12–30% slower than marathon pace.'); } }
  };
  function racePaceZones(pr, m, s, note) {
    const P = function (D) { return pr(m, s, D) / (D / 1000); }, mp = P(42195), hm = P(21097.5), tp = paceForDuration(pr, m, s, 3600);
    return { tp: tp, note: note,
      zones: [Z('Rec', 'Recovery', 'rec', mp * 1.30, Infinity), Z('E', 'Easy', 'easy', mp * 1.12, mp * 1.30), Z('L', 'Long / steady', 'steady', mp * 1.04, mp * 1.12),
        Z('M', 'Marathon', 'mp', ...band(mp, 3)), Z('HM', 'Half marathon', 'hmp', ...band(hm, 3)), Z('T', 'Threshold (1 hour)', 'thr', ...band(tp, 3)),
        Z('10K', '10K', 'cv', ...band(P(10000), 3)), Z('5K', '5K', 'int', ...band(P(5000), 3)), Z('Mile', 'Mile', 'rep', ...band(P(1609.34), 3))] };
  }
  const PACE_MODEL_IDS = ['best', 'vdot', 'mcmillan', 'tinman', 'hansons', 'riegel', 'cameron'];
  const PACE_MODEL_NAMES = { best: 'Best estimate' };
  Object.keys(PACE_MODELS).forEach(function (k) { PACE_MODEL_NAMES[k] = PACE_MODELS[k].name; });

  /* Contiguous classification bands from a model's zones: sorted slow → fast, cut midway through any gap or overlap. */
  function finishPaceModel(id, o) {
    const zones = o.zones.filter(function (z) { return z.fast > 0 && z.slow > z.fast - 1e-9; }).slice();
    const mid = function (z) { return z.slow === Infinity ? z.fast * 10 : (z.fast + z.slow) / 2; };
    zones.sort(function (a, b) { return mid(b) - mid(a); });
    zones.forEach(function (z, i) { z.lvl = Math.max(0, PACE_TAGS.indexOf(z.tag)); z.i = i; });
    const cuts = [];   // cuts[i] = boundary between zone i and zone i+1 (pace, s/km)
    for (let i = 0; i < zones.length - 1; i++) cuts.push((zones[i].fast + (zones[i + 1].slow === Infinity ? zones[i + 1].fast : zones[i + 1].slow)) / 2);
    return { id: id, name: PACE_MODEL_NAMES[id], zones: zones, cuts: cuts, tp: o.tp, V: o.V, note: o.note };
  }
  function paceModel(id, m, s) {
    if (id !== 'best') return finishPaceModel(id, PACE_MODELS[id].build(m, s));
    const all = Object.keys(PACE_MODELS).map(function (k) { return PACE_MODELS[k].build(m, s); });
    const zones = [];
    PACE_TAGS.forEach(function (tag) {
      let f = 0, sl = 0, nf = 0, ns = 0;
      all.forEach(function (o) {
        const zs = o.zones.filter(function (z) { return z.tag === tag; });
        if (!zs.length) return;
        f += Math.min.apply(null, zs.map(function (z) { return z.fast; })); nf++;
        const slow = Math.max.apply(null, zs.map(function (z) { return z.slow; }));
        if (slow !== Infinity) { sl += slow; ns++; }
      });
      if (nf) zones.push(Z(TAG_INFO[tag][0], TAG_INFO[tag][1], tag, f / nf, tag === 'rec' ? Infinity : sl / Math.max(1, ns)));
    });
    const tp = all.reduce(function (a, o) { return a + o.tp; }, 0) / all.length;
    return finishPaceModel('best', { zones: zones, tp: tp, note: 'Each zone is the average of the same kind of zone across all six pace models, and threshold pace is the average of their threshold paces.' });
  }

  /* Heart-rate zone systems, as % of LTHR (published ranges). */
  const HZ = function (code, name, lo, hi) { return { code: code, name: name, lo: lo, hi: hi }; };
  const HR_MODELS = {
    frielRun: { name: 'Joe Friel (running)', zones: [HZ('Z1', 'Recovery', 0, 84), HZ('Z2', 'Aerobic', 85, 89), HZ('Z3', 'Tempo', 90, 94), HZ('Z4', 'Sub-threshold', 95, 99), HZ('Z5a', 'Super-threshold', 100, 102), HZ('Z5b', 'Aerobic capacity', 103, 106), HZ('Z5c', 'Anaerobic capacity', 106.5, Infinity)] },
    frielBike: { name: 'Joe Friel (cycling / multisport)', zones: [HZ('Z1', 'Recovery', 0, 80), HZ('Z2', 'Aerobic', 81, 89), HZ('Z3', 'Tempo', 90, 93), HZ('Z4', 'Sub-threshold', 94, 99), HZ('Z5a', 'Super-threshold', 100, 102), HZ('Z5b', 'Aerobic capacity', 103, 106), HZ('Z5c', 'Anaerobic capacity', 106.5, Infinity)] },
    e8020: { name: '80/20 Endurance', zones: [HZ('Z1', 'Low aerobic', 0, 81), HZ('Z2', 'Moderate aerobic', 81, 90), HZ('X', 'Zone X (avoid)', 90, 95), HZ('Z3', 'Threshold', 95, 100), HZ('Y', 'Zone Y (avoid)', 100, 102), HZ('Z4', 'VO2max', 102, 105), HZ('Z5', 'Speed', 105, Infinity)] },
    coggan: { name: 'Andy Coggan', zones: [HZ('Z1', 'Active recovery', 0, 68), HZ('Z2', 'Endurance', 69, 83), HZ('Z3', 'Tempo', 84, 94), HZ('Z4', 'Lactate threshold', 95, 105), HZ('Z5', 'VO2max', 106, Infinity)] },
    oconnor: { name: 'Dr Will O\'Connor', zones: [HZ('Z1', 'Easy / recovery', 0, 84), HZ('Z2', 'Aerobic endurance', 85, 89), HZ('Z3', 'Steady / tempo', 90, 94), HZ('Z4', 'Threshold', 95, 100), HZ('Z5+', 'Above threshold (use pace)', 101, Infinity)] },
    coros: { name: 'COROS (LTHR)', zones: [HZ('Z1', 'Recovery', 0, 80), HZ('Z2', 'Aerobic endurance', 80, 90), HZ('Z3', 'Aerobic power', 90, 95), HZ('Z4', 'Threshold', 95, 102), HZ('Z5', 'Anaerobic endurance', 102, 106), HZ('Z6', 'Anaerobic power', 106, Infinity)] },
    garmin: { name: 'Garmin (%LTHR)', zones: [HZ('Z1', 'Warm up', 0, 79), HZ('Z2', 'Easy', 80, 88), HZ('Z3', 'Aerobic', 89, 94), HZ('Z4', 'Threshold', 95, 99), HZ('Z5', 'Maximum', 100, Infinity)] },
    amazfit: { name: 'Amazfit / Zepp (LTHR)', zones: [HZ('Z1', 'Recovery', 0, 81), HZ('Z2', 'Aerobic', 81, 90), HZ('Z3', 'Tempo', 90, 94), HZ('Z4', 'Threshold', 94, 100), HZ('Z5', 'VO2max', 100, Infinity)] }
  };
  /* Best estimate: six zones whose boundaries are the average of the matching boundaries in every system above. */
  (function () {
    const B = { // tops of recovery, aerobic, tempo, threshold, VO2max (null when a system has no such split)
      frielRun: [84.5, 89.5, 94.5, 99.5, 106.5], frielBike: [80.5, 89.5, 93.5, 99.5, 106.5], e8020: [81, 90, 95, 100, 105],
      coggan: [68.5, 83.5, 94.5, 105.5, null], oconnor: [84.5, 89.5, 94.5, 100.5, null], coros: [80, 90, 95, 102, 106],
      garmin: [79.5, 88.5, 94.5, 99.5, null], amazfit: [81, 90, 94, 100, null]
    };
    const avg = [0, 1, 2, 3, 4].map(function (k) {
      const v = Object.keys(B).map(function (m) { return B[m][k]; }).filter(function (x) { return x != null; });
      return v.reduce(function (a, b) { return a + b; }, 0) / v.length;
    });
    const r = function (x) { return Math.round(x * 2) / 2; };
    const c = avg.map(r);
    HR_MODELS.best = { name: 'Best estimate', zones: [HZ('Z1', 'Recovery', 0, c[0]), HZ('Z2', 'Aerobic', c[0], c[1]), HZ('Z3', 'Tempo', c[1], c[2]), HZ('Z4', 'Threshold', c[2], c[3]), HZ('Z5', 'VO2max', c[3], c[4]), HZ('Z6', 'Anaerobic', c[4], Infinity)] };
  })();
  const HR_MODEL_IDS = ['best', 'frielRun', 'frielBike', 'e8020', 'coggan', 'oconnor', 'coros', 'garmin', 'amazfit'];
  Object.keys(HR_MODELS).forEach(function (k) {
    const zs = HR_MODELS[k].zones, n = zs.length;
    zs.forEach(function (z, i) { z.i = i; z.lvl = Math.round(i / (n - 1) * 8); });
    HR_MODELS[k].cuts = zs.slice(0, -1).map(function (z, i) { return (z.hi + zs[i + 1].lo) / 2; });   // % of LTHR
  });
  /* Expected steady-state %LTHR for a speed given as a share of threshold speed (80/20 Endurance pairing). */
  const HR_MAP = [[0.40, 0.60], [0.60, 0.72], [0.76, 0.81], [0.87, 0.90], [0.93, 0.95], [1.00, 1.00], [1.02, 1.02], [1.15, 1.05], [1.40, 1.08]];
  function hrPctFor(speedFrac) {
    const t = HR_MAP;
    if (speedFrac <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) if (speedFrac <= t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (speedFrac - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
    return t[t.length - 1][1];
  }

  /* cfg: { raceM, raceSec, lthr, pm (pace model id), hm (HR model id) } → zone model, or null without a usable race. */
  function zoneModel(cfg) {
    if (!(cfg && cfg.raceM > 0 && cfg.raceSec > 0)) return null;
    const pace = cfg.raceSec / (cfg.raceM / 1000);
    if (pace < 100 || pace > 1500) return null;
    const V = vdot(cfg.raceM, cfg.raceSec);
    if (!(V > 10 && V < 95)) return null;
    const pmId = PACE_MODEL_IDS.indexOf(cfg.pm) >= 0 ? cfg.pm : 'best', hmId = HR_MODEL_IDS.indexOf(cfg.hm) >= 0 ? cfg.hm : 'best';
    const pm = paceModel(pmId, cfg.raceM, cfg.raceSec);
    const hm = HR_MODELS[hmId];
    const L = cfg.lthr > 0 ? cfg.lthr : 0;
    const P = {
      vdot: function (D) { return PRED.vdot(cfg.raceM, cfg.raceSec, D); }, riegel: function (D) { return PRED.riegel(cfg.raceM, cfg.raceSec, D); },
      cameron: function (D) { return PRED.cameron(cfg.raceM, cfg.raceSec, D); }
    };
    const pk = pmId === 'riegel' || pmId === 'cameron' ? [pmId] : (pmId === 'best' ? ['vdot', 'riegel', 'cameron'] : ['vdot']);
    const predict = function (D) { return pk.reduce(function (a, k) { return a + P[k](D); }, 0) / pk.length; };
    const preds = [[5000, '5K'], [10000, '10K'], [21097.5, 'Half'], [42195, 'Marathon']].map(function (d) { return { label: d[1], M: d[0], t: predict(d[0]) }; });
    return { V: V, tp: pm.tp, lthr: L, pm: pm, hm: hm, preds: preds, predictor: pk };
  }
  function paceZoneOf(pace, zm, walk) {
    if (walk) return 0;
    const c = zm.pm.cuts;
    for (let i = 0; i < c.length; i++) if (pace > c[i]) return i;
    return c.length;
  }
  function hrPct(pace, zm, walk) { return walk ? 0.6 : hrPctFor(zm.tp / pace); }
  function hrZoneOfPct(pct, zm) {
    const c = zm.hm.cuts, p = pct * 100;
    for (let i = 0; i < c.length; i++) if (p < c[i]) return i;
    return c.length;
  }
  function hrZoneOf(pace, zm, walk) { return hrZoneOfPct(hrPct(pace, zm, walk), zm); }
  /* Lowest and highest pace zone and HR zone touched between two distances. */
  function zoneSpan(res, a, b, zm) {
    const o = { p: [99, -1], h: [99, -1] };
    res.segs.forEach(function (s) {
      if (s.endM > a + 1e-6 && s.startM < b - 1e-6) {
        const p = paceZoneOf(s.pace, zm, s.walk), h = hrZoneOf(s.pace, zm, s.walk);
        o.p = [Math.min(o.p[0], p), Math.max(o.p[1], p)]; o.h = [Math.min(o.h[0], h), Math.max(o.h[1], h)];
      }
    });
    if (o.p[1] < 0) o.p = [0, 0];
    if (o.h[1] < 0) o.h = [0, 0];
    return o;
  }
  function timeInZones(res, zm) {
    const p = zm.pm.zones.map(function () { return 0; }), h = zm.hm.zones.map(function () { return 0; });
    res.segs.forEach(function (s) { p[paceZoneOf(s.pace, zm, s.walk)] += s.time; h[hrZoneOf(s.pace, zm, s.walk)] += s.time; });
    return { p: p, h: h };
  }
  /* bpm bounds of HR zone i: published % ranges; where one zone ends exactly where the next begins, the lower zone stops 1 bpm short. */
  function hrBpm(zm, i) {
    const L = zm.lthr, zs = zm.hm.zones, z = zs[i], nx = zs[i + 1];
    const lo = i === 0 ? 0 : Math.round(z.lo / 100 * L);
    let hi = !nx ? Infinity : Math.round(z.hi / 100 * L);
    if (nx && nx.lo <= z.hi) hi = Math.round(nx.lo / 100 * L) - 1;
    return [lo, hi];
  }
  /* bpm text for HR zones lo..hi of the chosen system. */
  function hrText(zm, lo, hi) {
    if (!zm.lthr) return '';
    if (hi === undefined) hi = lo;
    const a = hrBpm(zm, lo)[0], b = hrBpm(zm, hi)[1];
    if (a === 0 && b === Infinity) return 'any';
    if (a === 0) return '<' + (b + 1);
    if (b === Infinity) return '>' + (a - 1);
    return a + '–' + b;
  }
  function hrExpected(pace, zm, walk) { return zm.lthr ? Math.round(hrPct(pace, zm, walk) * zm.lthr) : 0; }


  /* Time at every 5 km plus the half-marathon mark, for distances that pass them. */
  function checkpoints(res) {
    const marks = [];
    for (let k = 5000; k < res.totalM - 1; k += 5000) marks.push({ M: k, label: (k / 1000) + 'K' });
    if (res.totalM > 21200) marks.push({ M: 21097.5, label: 'Half' });
    marks.sort(function (a, b) { return a.M - b.M; });
    return marks.map(function (c) { return { label: c.label, M: c.M, t: timeAt(res, c.M) }; });
  }

  function fmtT(sec) {
    let s = Math.round(sec);
    const sign = s < 0 ? '−' : '';
    s = Math.abs(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return sign + (h > 0 ? h + ':' + pad(m) + ':' + pad(r) : m + ':' + pad(r));
  }
  function fmtSigned(sec) {
    const r = Math.round(sec);
    if (r === 0) return '0:00';
    return (r > 0 ? '+' : '−') + fmtT(Math.abs(r));
  }
  function fmtKm(m) { return (Math.round(m / 10) / 100).toString(); }

  /* Consecutive splits with the same shown pace/speed, merged. */
  function runs(res, treadmill) {
    const out = [];
    res.segs.forEach(function (s) {
      const label = treadmill ? s.speed.toFixed(1) : fmtT(s.pace);
      const last = out[out.length - 1];
      if (last && last.label === label && !!last.walk === !!s.walk && last.role === s.role && last.incline === s.incline) { last.endM = s.endM; last.endT = s.cum; }
      else out.push({ label: label, walk: s.walk, role: s.role, incline: s.incline, startM: s.startM, endM: s.endM, startT: s.startT, endT: s.cum });
    });
    return out;
  }

  /* qdomyos-zwift treadmill workout XML. Rows are merged runs of equal speed; durations are whole
     seconds rounded on the cumulative clock so the total never drifts. res must be a treadmill plan. */
  function qzWorkout(res, opts) {
    opts = opts || {};
    const incline = opts.incline || 0;
    const esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
    const hms = function (s) {
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60, p = function (n) { return (n < 10 ? '0' : '') + n; };
      return p(h) + ':' + p(m) + ':' + p(r);
    };
    const rows = runs(res, true).map(function (x, i) {
      const speed = +x.label;
      const dur = Math.round(x.endT) - Math.round(x.startT);
      let msg = 'Interval ' + (i + 1) + (x.walk ? ' walk' : '') + (ZONE_TAG[x.role] ? ' ' + ZONE_TAG[x.role] : '') + ' (' + fmtKm(x.startM) + '-' + fmtKm(x.endM) + ' km)';
      if (opts.zones) { const zp = opts.zones, pc = 3600 / speed, hi = hrZoneOf(pc, zp, x.walk); msg += ' ' + zp.pm.zones[paceZoneOf(pc, zp, x.walk)].code + (zp.lthr ? ' ' + zp.hm.zones[hi].code + ' HR ' + hrText(zp, hi) : ''); }
      return { dur: dur, speed: speed, msg: msg, incline: x.incline != null ? x.incline : incline };
    }).filter(function (r) { return r.dur > 0; });
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<rows device="treadmill">\n';
    rows.forEach(function (r) {
      xml += '    <row duration="' + hms(r.dur) + '" speed="' + r.speed + '" inclination="' + r.incline + '" forcespeed="1" looptimehr="10">\n' +
        '        <textevent timeoffset="0" message="' + esc(r.msg) + '"/>\n    </row>\n';
    });
    xml += '</rows>\n';
    return { xml: xml, rows: rows, total: rows.reduce(function (a, r) { return a + r.dur; }, 0) };
  }

  const api = { qzWorkout: qzWorkout,
    STRATEGIES: STRATEGIES, MP_IDS: MP_IDS, UI_DEFS: UI_DEFS, RW_IDS: RW_IDS, resolveParams: resolveParams, RESHAPED_V5: RESHAPED_V5, LR_IDS: LR_IDS, LR_UI: LR_UI, ZONE_DEFAULTS: ZONE_DEFAULTS, ZONE_LABELS: ZONE_LABELS, ZONE_TAG: ZONE_TAG,
    isMpLike: function (id) { return MP_IDS.indexOf(id) >= 0 || !!LR[id]; }, PARAM_DEFAULTS: PARAM_DEFAULTS, params: params, plan: plan, timeAt: timeAt,
    checkpoints: checkpoints, windows: windows, windowsByTime: windowsByTime, distAt: distAt,
    vdot: vdot, predictTime: predictTime, PRED: PRED, zoneModel: zoneModel, paceZoneOf: paceZoneOf, hrZoneOf: hrZoneOf, hrPct: hrPct, hrExpected: hrExpected, zoneSpan: zoneSpan, timeInZones: timeInZones, hrText: hrText,
    PACE_MODEL_IDS: PACE_MODEL_IDS, PACE_MODEL_NAMES: PACE_MODEL_NAMES, HR_MODEL_IDS: HR_MODEL_IDS, HR_MODELS: HR_MODELS, paceModel: paceModel, fmtT: fmtT, fmtSigned: fmtSigned, fmtKm: fmtKm, runs: runs, buildSegments: buildSegments
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SplitEngine = api;
})(typeof self !== 'undefined' ? self : this);
