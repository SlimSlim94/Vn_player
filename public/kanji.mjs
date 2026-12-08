// Kanji glosses for the reader (2026-11-09, user: "can we make it so the kanji has English meaning in () after it"): the
// writer sets Sean's tattoos and other marks as bare kanji (雷, 炎, 爆, 迅), which read as pictures to an English reader.
// parse.mjs inline() appends "(meaning)" after each run of kanji on the page: a compound that is listed is glossed whole,
// anything else character by character; a character this list lacks is left alone. The voice text is untouched (plain()),
// so the narrator still reads the marks and no cached take changes.
const COMPOUNDS = {
    雷神: 'Raijin, thunder god', 風神: 'Fujin, wind god', 覚醒: 'awakening', 必殺: 'sure kill', 奥義: 'secret art', 奈落: 'abyss', 閃光: 'flash',
    疾風: 'gale', 雷鳴: 'thunderclap', 爆発: 'explosion', 迅雷: 'swift lightning', 炎上: 'blaze', 轟雷: 'roaring thunder', 無双: 'peerless',
    鬼神: 'demon god', 修羅: 'carnage', 殺気: 'bloodlust', 黒雷: 'black lightning', 雷光: 'lightning flash', 雷撃: 'lightning strike', 雷切: 'lightning cutter',
    一閃: 'one flash', 神速: 'godspeed', 不動: 'immovable', 天罰: 'divine punishment', 地獄: 'hell', 極楽: 'paradise', 永遠: 'eternity', 因果: 'karma',
    英雄: 'hero', 悪役: 'villain', 個性: 'quirk', 正義: 'justice', 復讐: 'revenge', 約束: 'promise', 家族: 'family', 兄弟: 'brothers', 守護: 'guardian',
    竜巻: 'tornado', 津波: 'tidal wave', 烈火: 'raging fire', 氷結: 'frozen', 鉄壁: 'iron wall', 無限: 'infinite', 虚無: 'void', 覇王: 'conqueror',
    一撃: 'one blow', 必中: 'sure hit', 百発: 'hundred shots', 千鳥: 'thousand birds', 万雷: 'ten thousand thunders', 紫電: 'violet lightning',
};
const KANJI = {
    雷: 'thunder', 炎: 'flame', 爆: 'burst', 迅: 'swift', 風: 'wind', 神: 'god', 鬼: 'demon', 龍: 'dragon', 竜: 'dragon', 刃: 'blade', 光: 'light', 闇: 'darkness',
    影: 'shadow', 無: 'nothing', 力: 'power', 心: 'heart', 火: 'fire', 水: 'water', 氷: 'ice', 土: 'earth', 金: 'gold', 空: 'sky', 天: 'heaven', 地: 'ground',
    海: 'sea', 月: 'moon', 日: 'sun', 星: 'star', 死: 'death', 生: 'life', 愛: 'love', 夢: 'dream', 怒: 'rage', 静: 'calm', 速: 'speed', 疾: 'swift', 閃: 'flash',
    轟: 'roar', 鋼: 'steel', 刀: 'sword', 剣: 'sword', 拳: 'fist', 斬: 'slash', 破: 'break', 砕: 'shatter', 殺: 'kill', 守: 'protect', 盾: 'shield', 弓: 'bow',
    矢: 'arrow', 毒: 'poison', 蛇: 'snake', 鴉: 'crow', 鷹: 'hawk', 兎: 'rabbit', 狼: 'wolf', 虎: 'tiger', 獅: 'lion', 鷲: 'eagle', 蝶: 'butterfly', 王: 'king',
    皇: 'emperor', 忍: 'endure', 道: 'way', 武: 'martial', 真: 'truth', 誠: 'sincerity', 義: 'duty', 勇: 'courage', 覚: 'awaken', 醒: 'wake', 必: 'certain',
    奥: 'inner', 黒: 'black', 白: 'white', 赤: 'red', 青: 'blue', 紫: 'violet', 緑: 'green', 銀: 'silver', 血: 'blood', 骨: 'bone', 魂: 'soul', 霊: 'spirit',
    夜: 'night', 朝: 'morning', 雨: 'rain', 雪: 'snow', 嵐: 'storm', 雲: 'cloud', 霧: 'mist', 煙: 'smoke', 灰: 'ash', 塵: 'dust', 岩: 'rock', 山: 'mountain',
    川: 'river', 森: 'forest', 花: 'flower', 桜: 'cherry blossom', 蓮: 'lotus', 鏡: 'mirror', 鎖: 'chain', 鍵: 'key', 門: 'gate', 塔: 'tower', 城: 'castle',
    家: 'home', 母: 'mother', 父: 'father', 兄: 'brother', 弟: 'little brother', 姉: 'sister', 妹: 'little sister', 子: 'child', 友: 'friend', 敵: 'enemy',
    罪: 'sin', 罰: 'punishment', 怨: 'grudge', 恨: 'resentment', 悲: 'sorrow', 哀: 'grief', 楽: 'joy', 喜: 'delight', 笑: 'laugh', 泣: 'cry', 叫: 'scream',
    眼: 'eye', 目: 'eye', 手: 'hand', 足: 'foot', 牙: 'fang', 爪: 'claw', 翼: 'wing', 角: 'horn', 尾: 'tail', 鱗: 'scale', 毛: 'fur', 肉: 'flesh',
    一: 'one', 二: 'two', 三: 'three', 四: 'four', 五: 'five', 六: 'six', 七: 'seven', 八: 'eight', 九: 'nine', 十: 'ten', 百: 'hundred', 千: 'thousand', 万: 'ten thousand',
    秒: 'second', 分: 'minute', 時: 'hour', 刻: 'moment', 永: 'eternal', 終: 'end', 始: 'beginning', 命: 'life', 運: 'fate', 縁: 'bond', 絆: 'bond', 契: 'pact',
    禁: 'forbidden', 封: 'seal', 印: 'mark', 呪: 'curse', 祈: 'prayer', 聖: 'holy', 魔: 'demon', 妖: 'bewitching', 幻: 'illusion', 夢: 'dream', 現: 'real',
    極: 'extreme', 限: 'limit', 超: 'beyond', 絶: 'absolute', 滅: 'ruin', 壊: 'destroy', 崩: 'collapse', 裂: 'rend', 貫: 'pierce', 撃: 'strike', 打: 'hit', 突: 'thrust',
    疾: 'swift', 飛: 'fly', 翔: 'soar', 跳: 'leap', 舞: 'dance', 歌: 'song', 音: 'sound', 響: 'echo', 声: 'voice', 言: 'word', 書: 'write', 読: 'read',
    鉄: 'iron', 銅: 'copper', 錆: 'rust', 油: 'oil', 塩: 'salt', 薬: 'medicine', 酒: 'sake', 茶: 'tea', 米: 'rice', 麺: 'noodles', 船: 'boat', 港: 'harbor',
    橋: 'bridge', 駅: 'station', 街: 'street', 町: 'town', 都: 'capital', 国: 'country', 世: 'world', 界: 'realm', 宙: 'cosmos', 宇: 'universe',
};
const CJK = /[㐀-䶿一-鿿]+/g;
/** The gloss for a run of kanji: a listed compound whole, else each listed character; '' when none is known. */
export function glossOf(run) {
    if (COMPOUNDS[run]) return COMPOUNDS[run];
    const parts = [...run].map((c) => KANJI[c]).filter(Boolean);
    return parts.length ? parts.join(', ') : '';
}
/** Text with "(meaning)" after each run of kanji that is not already followed by a parenthesis. The gloss is wrapped for styling. */
export function glossKanji(text, wrap = (g) => ` (${g})`) {
    return String(text).replace(CJK, (run, at, s) => { if (/^\s*[(（]/.test(s.slice(at + run.length))) return run; const g = glossOf(run); return g ? run + wrap(g) : run; });
}
