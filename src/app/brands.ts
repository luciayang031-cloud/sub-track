// Only fixed App Store IDs leave the server. Never send personal subscription names.
export const catalog = {
  us: {
    lysn:1425722238, weverse:1456559188, bubbleforjypnation:1538372244, bubbleforstarship:1667760766,
    spotify:324684580, notion:1232780281, applemusic:1108187390, youtube:544007664,
    youtubemusic:1017492454, netflix:363590051, disney:1446075923, chatgpt:6448311069,
    gemini:6477489729, claude:6473753684, deepseek:6737597349, canva:897446215,
    googleone:1451784328, googledrive:507874739, duolingo:570060128, telegram:686449807,
    discord:985746746, capcut:1500855883, goodnotes:1444383602, notability:360593530, x:333903271,
  },
  cn: {
    网易云音乐:590338362, qq音乐:414603431, 腾讯视频:458318329, 爱奇艺:393765873,
    优酷:336141475, 芒果tv:629774477, bilibili:736536022, 百度网盘:547166701,
    夸克:1160172628, 剪映:1458072671, 美图秀秀:416048305, 小红书:741292507,
    wps:599852710, 豆包:6459478672,
  },
};
const aliases:Record<string,string>={
  lysn:'lysn',泡泡:'lysn',bubble:'lysn',dearububble:'lysn',dearu:'lysn',리슨:'lysn',버블:'lysn',
  smbubble:'lysn',sm泡泡:'lysn',bubbleforsm:'lysn',jyp泡泡:'bubbleforjypnation',jypbubble:'bubbleforjypnation',
  starship泡泡:'bubbleforstarship',gpt:'chatgpt',openai:'chatgpt',googlegemini:'gemini',
  苹果音乐:'applemusic',am:'applemusic',yt:'youtube',ytmusic:'youtubemusic',油管:'youtube',
  网飞:'netflix',奈飞:'netflix',迪士尼:'disney',多邻国:'duolingo',twitter:'x',推特:'x',
  网易云:'网易云音乐',网易云黑胶:'网易云音乐',qqmusic:'qq音乐',哔哩哔哩:'bilibili',b站:'bilibili',
  芒果:'芒果tv',iqiyi:'爱奇艺',优酷视频:'优酷',夸克网盘:'夸克',剪映专业版:'剪映',wpsoffice:'wps',
};
export function brandKey(name:string) {
  const raw=name.normalize('NFKC').trim().toLowerCase();
  const compact=raw.replace(/[\s._+·/()（）-]/gu,'');
  if (/^(lysn|리슨|dearububble|smbubble|sm泡泡|泡泡)/u.test(compact) || /^bubble(?:\s*[-(·:／]|\s+nct)/u.test(raw)) return 'lysn';
  const key=compact.replace(/(premium|plus|pro|max|ultra|family|student|supervip|svip|vip|黑胶|大会员|超级会员|会员|家庭版|学生版|月付|年付|订阅|\d+(?:gb|tb))+$/u,'');
  return Object.hasOwn(aliases,key)?aliases[key]:key;
}
