// 香气色标映射 · 按叶心农香韵取色（非 Edwards 族）
// 2026-12-14 定稿。色带/标签/轮盘配色的唯一色源。
// 花香八韵：清→清甜→甜→甜鲜→鲜→鲜幽→幽→幽清（环渡顺序）
// 2026-12-14 改为按代表花真实花色：白花韵=白系、粉花韵=粉系、黄花韵=黄
// 非花香十二韵：青滋→草→木→蜜甜→脂蜡→膏→琥珀→动物→辛→豆→果→酒（绿黄橙棕暖段）

// 八花香韵 → 色（按代表花真实花色，低饱和 Morandi）
const FLORAL_RHYME = {
  '清韵':     '#F2E4E6',  // 梅花：白透粉，冷粉白
  '清甜韵':   '#EBC6D2',  // 香石竹/康乃馨：柔粉
  '甜韵':     '#E8A9B8',  // 玫瑰：粉红
  '甜鲜韵':   '#DCC4DC',  // 风信子淡紫+栀子白：淡藕紫
  '鲜韵':     '#F7F0DF',  // 茉莉/橙花：暖奶白（白底上偏淡，用时配描边）
  '鲜幽韵':   '#EAE2EC',  // 紫丁香淡紫+铃兰白：淡紫白（以白为主微紫）
  '幽韵':     '#E2E4EE',  // 水仙/晚香玉：冷白（夜香偏冷）
  '幽清韵':   '#E6E3C8'   // 桂花/金合欢：淡金黄
};

// 十二非花香韵 → 色
const NONFLORAL_RHYME = {
  '青滋香': '#C0DD97',
  '草香':   '#9ed4ba',
  '木香':   '#639922',
  '蜜甜香': '#F2E79F',
  '脂蜡香': '#FAC775',
  '膏香':   '#EF9F27',
  '琥珀香': '#BA7517',
  '动物香': '#993C1D',
  '辛香':   '#D85A30',
  '豆香':   '#854F0B',
  '果香':   '#F2C14E',  // 果香总韵：暖黄（不再是粉，避免与花香撞色）
  '酒香':   '#A32D2D'
};

// 果香韵下细分（汪清如/叶心农体系：果香→柑橘/浆果/坚果/瓜果）
// 2026-12-14 柑橘再细分：按各柑橘真实果皮色（青柠绿/柠檬黄/柚淡黄/橘橙黄/甜橙橙/香柠檬黄绿）
const FRUITY_SUB = {
  // 柑橘小类 — 各按真实果皮色
  '青柠':   '#A8C47A',  // 来檬/青柠：绿色（唯一该用绿的柑橘）
  '柠檬':   '#F2D75B',  // 柠檬：明亮黄
  '柚子':   '#EDE3A0',  // 柚：淡黄（红柚另算，取常见蜜柚淡黄）
  '橘子':   '#EFAE4A',  // 蜜橘/宽皮橘：橙黄
  '甜橙':   '#EF8B3C',  // 甜橙/脐橙：鲜艳橙
  '香柠檬': '#D4D96A',  // 佛手柑/bergamot：黄绿（香料，非鲜果）
  '柑橘':   '#F2D75B',  // 泛指柑橘：回退到柠檬黄（主流印象）
  // 其他果香小类
  '浆果': '#D4537E',  // 覆盆子/黑醋栗 —— 浆果红紫
  '坚果': '#BA7517',  // 苦杏仁/核桃/椰子 —— 坚果棕黄
  '瓜果': '#9ED4BA'   // 西瓜/黄瓜(二甲基庚烯醛) —— 瓜果青绿
};

const ALL_RHYME = Object.assign({}, FLORAL_RHYME, NONFLORAL_RHYME);

// 代表物/原料 → 叶心农香韵（依据八香环渡/十二香环渡文献核实）
const MATERIAL_RHYME = {
  // 花香
  '梅花':'清韵','薰衣草':'清韵','菊花':'清韵','洋甘菊':'清韵',
  '香石竹':'清甜韵','康乃馨':'清甜韵','丁香':'清甜韵',
  '玫瑰':'甜韵','月季':'甜韵','蔷薇':'甜韵',
  '风信子':'甜鲜韵','栀子':'甜鲜韵','忍冬':'甜鲜韵','金银花':'甜鲜韵',
  '茉莉':'鲜韵','橙花':'鲜韵','玳玳花':'鲜韵','白兰花':'鲜韵','依兰':'鲜韵',
  '紫丁香':'鲜幽韵','铃兰':'鲜幽韵','广玉兰':'鲜幽韵',
  '水仙':'幽韵','晚香玉':'幽韵',
  '金合欢':'幽清韵','桂花':'幽清韵','紫罗兰':'幽清韵',
  // 非花香 — 果香韵细分（柑橘再分六种）
  '柠檬':'柠檬','青柠':'青柠','来檬':'青柠','柚子':'柚子','蜜柚':'柚子','文旦':'柚子',
  '橘子':'橘子','蜜橘':'橘子','宽皮橘':'橘子','柑':'橘子',
  '甜橙':'甜橙','脐橙':'甜橙','橙':'甜橙','血橙':'甜橙',
  '香柠檬':'香柠檬','佛手柑':'香柠檬','柑橘':'柑橘',
  '浆果':'浆果','覆盆子':'浆果','黑醋栗':'浆果','桃':'浆果','苹果':'浆果',
  '坚果':'坚果','苦杏仁':'坚果','核桃':'坚果','椰子':'坚果',
  '瓜果':'瓜果','西瓜':'瓜果','哈密瓜':'瓜果',
  '果香':'果香',  // 泛指时回退到果香总韵
  '广藿':'木香','檀香':'木香','雪松':'木香','木香':'木香',
  '橡苔':'木香',  // 苔香归木香（叶心农无独立苔韵）
  '树苔':'木香',  // 2026-12-14 本地验证发现缺失：案例原文「橡苔，树苔」——与橡苔同类，苔香归木香
  '麝香':'动物香','龙涎香':'动物香','灵猫香':'动物香','动物香':'动物香',
  '龙涎酮':'琥珀香','龙涎醚':'琥珀香','降龙涎醚':'琥珀香',
  '香草':'豆香','香豆素':'豆香',
  '琥珀':'琥珀香','乳香':'膏香',
  '粉感':'脂蜡香'
};

// 取某原料的色：果香韵先看四小类，再回退到总韵
function rhymeOfMaterial(name){ return MATERIAL_RHYME[name] || null; }
function colorOfMaterial(name){
  const r = rhymeOfMaterial(name);
  if(!r) return '#ececec';  // 未在表里 → 灰（否定语义，不硬凑）
  if(r === '果香' || FRUITY_SUB[r]) {
    // 原料本身命中子类（如柑橘）直接用子类色；泛指果香用总韵色
    return FRUITY_SUB[r] || NONFLORAL_RHYME['果香'];
  }
  return ALL_RHYME[r];
}

// ── 缎面光泽渐变（线性色带专用，2026-12-14 用户选 B）──
// 语义：线性香"始终如一"，色相/饱和度锁死，只让明度起伏，不产生"有变化"的错觉。
// 深端 l-0.09、亮端 l+0.12；浅色(l>0.75)亮端收敛到 0.95，避免顶成纯白。
function hex2hsl(hex){
  let r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255;
  let max=Math.max(r,g,b),min=Math.min(r,g,b),h=0,s=0,l=(max+min)/2;
  if(max!==min){let d=max-min;s=l>0.5?d/(2-max-min):d/(max+min);
    if(max===r)h=((g-b)/d+(g<b?6:0));else if(max===g)h=(b-r)/d+2;else h=(r-g)/d+4;h/=6}
  return [h*360,s,l];
}
function hsl2hex(h,s,l){
  h=((h%360)+360)%360/360;s=Math.max(0,Math.min(1,s));l=Math.max(0,Math.min(1,l));
  let r,g,b;
  if(s===0){r=g=b=l}else{
    const f=(p,q,t)=>{if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p};
    let q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;
    r=f(p,q,h+1/3);g=f(p,q,h);b=f(p,q,h-1/3);
  }
  return '#'+[r,g,b].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
}
function shiftLightness(hex,dl){
  let [h,s,l]=hex2hsl(hex);
  let L = l>0.75 ? Math.min(0.95,l+dl) : l+dl;
  return hsl2hex(h,s,L);
}
// 返回一条 CSS linear-gradient 字符串：深→亮→深（缎面光泽）
function sheenGradient(hex){
  return 'linear-gradient(90deg,'+shiftLightness(hex,-0.09)+','+shiftLightness(hex,0.12)+','+shiftLightness(hex,-0.09)+')';
}

// 导出（Node/浏览器通用）
if (typeof module !== 'undefined') module.exports = { FLORAL_RHYME, NONFLORAL_RHYME, FRUITY_SUB, ALL_RHYME, MATERIAL_RHYME, rhymeOfMaterial, colorOfMaterial, sheenGradient, shiftLightness };

// 浏览器适配：挂到全局，供网页 app 使用
if (typeof window !== 'undefined') {
  window.PALETTE = { FLORAL_RHYME, NONFLORAL_RHYME, FRUITY_SUB, ALL_RHYME, MATERIAL_RHYME, rhymeOfMaterial, colorOfMaterial, sheenGradient, shiftLightness };
}
