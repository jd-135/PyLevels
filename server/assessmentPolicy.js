export const PASS_PERCENT = 90;
export const isPassingScore = score => Number.isFinite(score) && score >= PASS_PERCENT;
