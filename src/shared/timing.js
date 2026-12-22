// Display-time factor (calm mode). Games multiply their durations by K().
let f = () => 1;
export function K() { return f(); }
export function setTimeFactor(fn) { f = fn; }
