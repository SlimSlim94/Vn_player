// NanoGPT model picker (2026-12-07): how a picked model is sized for Run 4. Shared by server.js (applies it) and app.js (shows it).
// m = { ctx, maxOut, in, out, sub, reasoning, efforts } from /api/nanogpt/models; want = a context size asked for (0 = auto).
//  context    the model's limit, at most 300k unless asked (300k = what Kimi K3.1 runs at)
//  reply      its max output, at most 32k and a quarter of the context (thinking counts against it)
//  lore %     the lorebook budget (ST's world_info_budget, a % of context minus reply) sized so the preset's rules and the cards
//             (FIXED, measured 2026-12-07 at ~31k tokens) and ~30k tokens of recent chat still fit; 10-50%, 50% = the other writers
//  effort     the highest reasoning level the model takes, in ST's NanoGPT terms (ST sends one notch lower: 'max' -> 'high')
//  cost       per reply: the prompt (Run 4 runs ~160-170k when there is room) + ~6k out; 0 when the subscription covers it
export const PICK = { CTX: 300000, FIXED: 34000, HIST: 30000, WI_NORMAL: 50, MIN_CTX: 60000, TIGHT_CTX: 110000 };

export function pickPlan(m, want = 0) {
    const ctx = Math.max(8000, Math.min(m.ctx || 128000, want || PICK.CTX));
    const out = Math.max(4000, Math.min(m.maxOut || 16384, 32000, Math.floor(ctx / 4)));
    const avail = ctx - out, wiTok = avail - PICK.FIXED - Math.min(PICK.HIST, avail * 0.3);
    const wi = Math.max(10, Math.min(PICK.WI_NORMAL, Math.round(100 * wiTok / avail)));
    const e = m.efforts || [];
    const effort = !m.reasoning ? 'auto' : e.includes('high') ? 'max' : e.includes('medium') ? 'high' : e.includes('low') ? 'medium' : 'auto';
    const promptTok = Math.min(avail, 170000);
    const cost = m.sub ? 0 : (promptTok * (m.in || 0) + 6000 * (m.out || 0)) / 1e6;
    return { ctx, out, wi, lore: Math.round(wi / 100 * avail), effort, fit: ctx < PICK.MIN_CTX ? 'too small' : ctx < PICK.TIGHT_CTX ? 'tight' : 'ok', cost: Math.round(cost * 1000) / 1000 };
}
