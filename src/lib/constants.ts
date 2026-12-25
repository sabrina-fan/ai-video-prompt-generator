import type { CharacterData, Option, WizardData } from "./types";

export const CUSTOM_VALUE = "__custom__";

export const emptyCharacterData: CharacterData = {
  count: "",
  gender: "",
  age: "",
  occupation: "",
  clothing: "",
  appearance: "",
  voice: "",
};

export const initialWizardData: WizardData = {
  duration: 15,
  aspectRatio: "",
  videoType: "",
  market: "中国大陆",
  spokenLanguage: "中文",
  scene: "",
  characterData: { ...emptyCharacterData },
  cameraPosition: "",
  shootingStyle: "",
  productName: "",
  productImage: null,
  productFeatures: [],
  sellingPoints: "",
  targetAudience: "",
  usageScenarios: "",
  timeline: [],
  timelineInstruction: "",
  optimizedSellingPoints: "",
  optimizedUsageScenario: "",
  voiceDescription: "",
  lipSync: true,
  ambientSound: "",
  avoidIssues: [],
  consistencyRequirements: "",
};

export const aspectRatioOptions: Option[] = [
  { label: "9:16 竖屏", value: "9:16" },
  { label: "16:9 横屏", value: "16:9" },
  { label: "1:1 方形", value: "1:1" },
  { label: "4:3", value: "4:3" },
  { label: "21:9 超宽", value: "21:9" },
];

export const videoTypeOptions: Option[] = [
  { label: "剧情带货", value: "剧情带货", desc: "通过故事情节自然植入产品" },
  { label: "黄金3秒", value: "黄金3秒", desc: "前3秒强 hook 抓住注意力" },
  { label: "千川硬广", value: "千川硬广", desc: "直接展示产品卖点，强转化" },
  { label: "前后对比", value: "前后对比", desc: "使用前后效果对比突出产品" },
  { label: "痛点开头", value: "痛点开头", desc: "先抛出用户痛点再引出产品" },
  { label: "素人KOC分享", value: "素人KOC分享", desc: "真实用户视角分享使用体验" },
  { label: "口播介绍产品", value: "口播介绍产品", desc: "主播面对镜头直接介绍产品" },
];

export const sceneOptions: Option[] = [
  { label: "室内家居", value: "室内家居环境" },
  { label: "户外街道", value: "户外街道/城市" },
  { label: "办公室", value: "现代办公室" },
  { label: "咖啡厅/餐厅", value: "咖啡厅或餐厅" },
  { label: "自然风光", value: "自然风光/公园" },
  { label: "摄影棚/纯色背景", value: "摄影棚或纯色背景" },
  { label: "商场/店铺", value: "商场或店铺" },
  { label: "自定义", value: CUSTOM_VALUE },
];

export const characterCountOptions: Option[] = [
  { label: "单人", value: "单人出镜" },
  { label: "双人", value: "双人出镜" },
  { label: "多人", value: "多人出镜（3人及以上）" },
  { label: "无人物", value: "无人物出镜（纯产品展示）" },
];

export const genderOptions: Option[] = [
  { label: "男性", value: "男性" },
  { label: "女性", value: "女性" },
  { label: "不限", value: "" },
];

export const ageOptions: Option[] = [
  { label: "儿童(6-12岁)", value: "约6-12岁的儿童" },
  { label: "青少年(13-17岁)", value: "约13-17岁的青少年" },
  { label: "青年(18-25岁)", value: "约18-25岁的青年" },
  { label: "中青年(25-35岁)", value: "约25-35岁的中青年" },
  { label: "中年(35-50岁)", value: "约35-50岁的中年人" },
  { label: "中老年(50-65岁)", value: "约50-65岁的中老年人" },
  { label: "老年(65岁+)", value: "约65岁以上的老年人" },
];

export const occupationOptions: Option[] = [
  { label: "学生", value: "学生" },
  { label: "白领/上班族", value: "白领/上班族" },
  { label: "宝妈/家庭主妇", value: "宝妈/家庭主妇" },
  { label: "自由职业者", value: "自由职业者" },
  { label: "运动达人", value: "运动达人/健身爱好者" },
  { label: "美妆博主", value: "美妆/时尚博主" },
  { label: "职场精英", value: "职场精英/管理层" },
  { label: "退休人士", value: "退休人士" },
  { label: "其他", value: CUSTOM_VALUE },
];

export const clothingOptions: Option[] = [
  { label: "休闲装", value: "休闲装（T恤+牛仔裤）" },
  { label: "职业装", value: "职业装（衬衫+西裤/裙装）" },
  { label: "运动装", value: "运动装（运动上衣+运动裤）" },
  { label: "家居服", value: "家居服（睡衣/浴袍）" },
  { label: "正装/礼服", value: "正装或礼服" },
  { label: "文艺风", value: "文艺风（棉麻/宽松）" },
  { label: "时尚潮流", value: "时尚潮流穿搭" },
  { label: "其他", value: CUSTOM_VALUE },
];

export const shootingStyleOptions: Option[] = [
  { label: "手机UGC风格", value: "手机UGC风格" },
  { label: "专业广告", value: "专业广告风格" },
  { label: "电影质感", value: "电影质感风格" },
  { label: "生活记录", value: "生活记录风格" },
  { label: "复古胶片", value: "复古胶片风格" },
  { label: "清新日系", value: "清新日系风格" },
];

export const cameraPositionOptions: Option[] = [
  { label: "正面平视", value: "正面平视位置" },
  { label: "俯拍/鸟瞰", value: "俯拍位置" },
  { label: "仰拍", value: "仰拍位置" },
  { label: "侧面", value: "侧面位置" },
  { label: "手持跟拍", value: "手持跟拍" },
  { label: "第一人称视角", value: "第一人称视角" },
];

export const marketOptions: Option[] = [
  { label: "🇨🇳 中国大陆", value: "中国大陆" },
  { label: "🇭🇰 中国港澳台", value: "中国港澳台" },
  { label: "🇺🇸 北美", value: "北美（美国/加拿大）" },
  { label: "🇬🇧 欧洲", value: "欧洲" },
  { label: "🇲🇽 拉美", value: "拉丁美洲（西语区）" },
  { label: "🇧🇷 巴西", value: "巴西（葡语区）" },
  { label: "🇹🇭 泰国", value: "泰国" },
  { label: "🇻🇳 越南", value: "越南" },
  { label: "🇮🇩 东南亚", value: "东南亚（印尼/马来等）" },
  { label: "其他市场", value: CUSTOM_VALUE },
];

export const spokenLanguageOptions: Option[] = [
  { label: "中文（普通话）", value: "普通话" },
  { label: "粤语", value: "粤语" },
  { label: "英语", value: "英语" },
  { label: "西班牙语", value: "西班牙语" },
  { label: "葡萄牙语", value: "葡萄牙语" },
  { label: "法语", value: "法语" },
  { label: "泰语", value: "泰语" },
  { label: "越南语", value: "越南语" },
  { label: "印尼语/马来语", value: "印尼语/马来语" },
  { label: "其他语言", value: CUSTOM_VALUE },
];

export const productIssueOptions: Option[] = [
  { label: "产品变形/失真", value: "产品变形、换色、换款或标识错误" },
  { label: "文字/Logo错误", value: "产品文字、Logo出现错误或模糊" },
  { label: "产品颜色偏差", value: "产品颜色与实物不符或出现色差" },
  { label: "包装破损/变形", value: "产品包装出现破损、变形或不完整" },
  { label: "材质质感失真", value: "产品材质质感不真实（如金属变塑料感）" },
  { label: "尺寸比例错误", value: "产品尺寸比例失调或与实际不符" },
];

export const characterIssueOptions: Option[] = [
  { label: "表情僵硬/不自然", value: "人物表情僵硬或不自然" },
  { label: "动作不流畅", value: "人物动作不流畅或违反物理规律" },
  { label: "口型不同步", value: "口型与台词不同步" },
  { label: "人物形象跳变", value: "人物面部特征、发型或体型在不同镜头间跳变" },
  { label: "服装变化", value: "人物服装/造型在不同镜头间不一致" },
  { label: "肤色变化", value: "人物肤色在不同镜头间出现明显变化" },
  { label: "手部畸形", value: "人物手部出现畸形、多余手指或动作异常" },
];

export const sceneIssueOptions: Option[] = [
  { label: "场景不连贯", value: "场景切换不连贯或穿帮" },
  { label: "光线不一致", value: "光线方向或色温不一致" },
  { label: "画面闪烁/跳帧", value: "画面闪烁、跳帧或模糊" },
  { label: "背景物体突变", value: "背景中的物体突然消失或变化" },
  { label: "空间逻辑错误", value: "场景空间逻辑不合理（如镜子反射错误）" },
];

export interface VideoTypeNarrative {
  narrative: string;
  hook: string;
  cta: string;
}

export const videoTypeNarratives: Record<string, VideoTypeNarrative> = {
  剧情带货: {
    narrative:
      "先铺垫生活化小情节，渲染人物与产品的自然接触，通过真实使用场景引出产品，结尾顺势引导下单",
    hook: "以一个生活化片段开场（整理物品、正准备出门、日常使用困扰），制造代入感",
    cta: "自然喊出口号，如'好东西就是用来分享的，喜欢的姐妹直接带回家'",
  },
  黄金3秒: {
    narrative:
      "前3秒制造强烈视觉冲击或悬念钩子快速吸睛，随后紧凑推进卖点，结尾快速转化",
    hook: "前3秒用一个极具冲击力的动作或一句话抓住眼球（如产品怼镜头+反差台词），制造'这是什么'的好奇心",
    cta: "语气强势收尾，如'别再犹豫了，手慢真的一件难求，快去冲'",
  },
  千川硬广: {
    narrative:
      "直给产品卖点，信息密度高、节奏快，一镜到底不停赘述，靠强卖点堆叠驱动转化",
    hook: "开场直接点出核心卖点或利益点，开门见山不绕弯",
    cta: "强调限时权益，如'今天下单还有专属优惠，错过这波就没了'",
  },
  前后对比: {
    narrative:
      "先展示使用前的问题/困扰状态，再切换展示使用后的改善效果，用反差建立说服力",
    hook: "用'使用前'的痛点画面开场（皱眉、困扰、效果不佳），建立情感共鸣",
    cta: "给出行动理由，如'想让效果也这么好，就趁现在入手试试'",
  },
  痛点开头: {
    narrative:
      "先精准描述目标人群的真实困扰，建立认同感，再引出产品作为解决方案，展示解决过程",
    hook: "用一句直击痛点的话开场（如'是不是也一直被这个问题困扰'），引发共鸣",
    cta: "给出情感收尾，如'告别这个困扰，从这一件开始'",
  },
  素人KOC分享: {
    narrative:
      "以'朋友安利'式的真实口吻分享使用体验，强调真实、自然、不做作，像邻家朋友真诚推荐",
    hook: "以真实使用开场（正在使用/刚入手），语气松弛自然，拉近距离",
    cta: "真诚平实收尾，如'我自己用下来真的不错，大家可以试试看'",
  },
  口播介绍产品: {
    narrative:
      "博主面对镜头条理清晰地逐点介绍产品卖点与用法，节奏稳、逻辑清晰，靠专业讲解建立信任",
    hook: "直接报出产品定位开场（如'今天给你们介绍一个XX'），主播式展示形象",
    cta: "专业引导，如'想要的朋友点下方链接，报我名字有惊喜'",
  },
};

export function isCustom(value: string, options: Option[]): boolean {
  return Boolean(
    value && (value === CUSTOM_VALUE || !options.some((o) => o.value === value)),
  );
}

export function customValue(value: string): string {
  return value === CUSTOM_VALUE ? "" : value;
}

export function durationBucket(duration: number): "short" | "medium" | "long" {
  return duration <= 15 ? "short" : duration <= 30 ? "medium" : "long";
}

export function buildCharacterDescription(data: CharacterData): string {
  if (data.appearance && data.appearance.length > 50) {
    return data.appearance;
  }
  const parts: string[] = [];
  if (data.count && data.count !== "无人物出镜（纯产品展示）") {
    parts.push(data.count);
  }
  if (data.gender && data.gender !== "不限") {
    parts.push(data.gender);
  }
  if (data.age) parts.push(data.age);
  if (data.occupation && data.occupation !== CUSTOM_VALUE) {
    parts.push(`职业为${data.occupation}`);
  }
  if (data.clothing && data.clothing !== CUSTOM_VALUE) {
    parts.push(`穿着${data.clothing}`);
  }
  if (data.appearance) parts.push(data.appearance);
  return parts.join("，");
}

export function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return (
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 10) +
    "-" +
    Math.random().toString(36).slice(2, 10)
  );
}
