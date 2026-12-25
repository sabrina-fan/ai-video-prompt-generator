import type {
  AudioRequest,
  CharacterRequest,
  CompatApi,
  CompatCharacterData,
  CompatRequest,
  ConstraintsRequest,
  TimelineRequest,
} from "../../src/lib/server/compat-ai/contracts.ts";

export type SampleSplit =
  | "baseline"
  | "train"
  | "dev"
  | "held_out"
  | "repeat";

export interface PlannedSample {
  id: string;
  api: CompatApi;
  endpoint: string;
  split: SampleSplit;
  order: number;
  repeatOf?: string;
  sealed: boolean;
  variables: string[];
  request: CompatRequest;
}

export interface ProductScenario {
  category: string;
  productName: string;
  productFeatures: string[];
  sellingPoints: string;
  targetAudience: string;
  usageScenarios: string;
}

export const ENDPOINTS: Record<CompatApi, string> = {
  character: "/api/generate-character",
  timeline: "/api/generate-timeline",
  audio: "/api/generate-audio",
  constraints: "/api/generate-constraints",
};

const LONG_APPEARANCE =
  "人物为二十五岁左右的年轻女性，鹅蛋脸，自然肤色，黑色锁骨发略微内扣，眼神清亮，鼻梁自然，嘴角带轻微笑意。上身穿浅米色针织开衫和白色内搭，下身是深色直筒裤，佩戴细框眼镜和小巧耳钉，整体干净利落。双手修长，动作自然，全程保持同一张脸、同一套服装和同一发型，皮肤保留真实纹理与细小瑕疵，不做夸张磨皮。";

const LONG_VOICE =
  "年轻女性的声音，音色清亮但不尖锐，普通话标准，语气亲切自然，像朋友面对面分享。开头语速稍快以建立注意力，讲解卖点时放慢并清楚重读关键词，句间保留自然呼吸和短暂停顿，情绪随内容有轻微起伏，不端着、不喊麦。";

const LONG_INSTRUCTION =
  "0-3秒先拍一个贴近镜头的真实痛点瞬间，不要先报产品名；3-8秒用连续动作引出产品并展示关键细节；中段加入使用前后对比，镜头保持同一空间关系，不能凭空换场景；最后3秒让人物自然看向镜头完成转化。整体节奏前快后稳，每段只安排一个核心动作，台词与画面一一对应，避免花哨转场和画面字幕。";

const LONG_SELLING =
  "解决日常使用中的核心不便，操作直观，收纳方便，材质与细节易于展示，适合通勤、居家和短途出行等多种场景，能够在短视频中通过真实动作清楚呈现。";

const LONG_AUDIENCE =
  "注重实用体验与生活品质的年轻上班族、学生、年轻家庭，以及刚开始关注该类产品、希望用简单方式改善日常体验的人群。";

const LONG_USAGE =
  "早晨出门前的准备、办公室或学习间隙、通勤路上、周末短途出行、居家整理以及需要快速完成任务的临时场景。";

const PRODUCTS: Record<"train" | "dev" | "held_out", ProductScenario[]> = {
  train: [
    {
      category: "宠物用品",
      productName: "森爪益生菌冻干",
      productFeatures: ["独立小袋包装", "低温冻干锁鲜", "鸡肉与鸭肉双拼"],
      sellingPoints: "改善挑食与软便，独立小袋方便随身携带",
      targetAudience: "养猫养狗的年轻家庭",
      usageScenarios: "居家拌粮、外出旅行和训练奖励",
    },
    {
      category: "厨房小家电",
      productName: "鲸落便携榨汁杯",
      productFeatures: ["350ml杯身", "六叶刀头", "Type-C充电"],
      sellingPoints: "随手榨汁，清洗方便，通勤和办公室都能用",
      targetAudience: "上班族与学生",
      usageScenarios: "办公室下午茶、健身后补水和周末出游",
    },
    {
      category: "母婴用品",
      productName: "云朵恒温调奶器",
      productFeatures: ["37-55℃恒温", "1.2L玻璃壶", "触控夜灯"],
      sellingPoints: "夜起冲泡更省心，温度稳定，操作直观",
      targetAudience: "新手父母",
      usageScenarios: "夜间冲奶、居家饮水和旅行备用",
    },
    {
      category: "户外装备",
      productName: "岩途折叠露营灯",
      productFeatures: ["IPX5防水", "三档亮度", "折叠挂钩", "1200mAh电池"],
      sellingPoints: "可折叠收纳，照明柔和，适合多种户外场景",
      targetAudience: "周末露营与自驾人群",
      usageScenarios: "帐篷照明、夜间徒步和停电应急",
    },
  ],
  dev: [
    {
      category: "美妆护肤",
      productName: "雪松氨基酸洁面慕斯",
      productFeatures: ["氨基酸表活", "按压慕斯泵头", "150ml容量"],
      sellingPoints: "泡沫细腻，冲洗方便，适合日常清洁",
      targetAudience: "关注温和清洁的年轻消费者",
      usageScenarios: "早晚洁面、出差旅行和健身后清洁",
    },
    {
      category: "数码配件",
      productName: "脉屿磁吸充电宝",
      productFeatures: ["10000mAh", "磁吸无线充电", "20W有线快充"],
      sellingPoints: "吸附稳固，双模充电，通勤携带轻巧",
      targetAudience: "手机重度使用的通勤族",
      usageScenarios: "通勤、高铁和短途旅行",
    },
    {
      category: "家居清洁",
      productName: "清岚无线除螨仪",
      productFeatures: ["无线手持", "UV灯", "双拍打"],
      sellingPoints: "床铺沙发清洁更省力，机身轻，收纳方便",
      targetAudience: "租房青年与有宠家庭",
      usageScenarios: "卧室、客厅沙发和车内清洁",
    },
    {
      category: "运动健身",
      productName: "岚步计数跳绳",
      productFeatures: ["无绳与有绳双模式", "电子计数", "长度可调"],
      sellingPoints: "室内也能练，计数直观，收纳不占地方",
      targetAudience: "居家健身的年轻人",
      usageScenarios: "居家训练、健身房热身和户外运动",
    },
  ],
  held_out: [
    {
      category: "食品饮料",
      productName: "晨汐冷萃燕麦奶",
      productFeatures: ["0乳糖", "250ml×12盒", "常温保存"],
      sellingPoints: "口感顺滑，咖啡和谷物搭配都方便",
      targetAudience: "早餐匆忙的上班族与乳糖不耐人群",
      usageScenarios: "早餐、办公室咖啡和健身后饮用",
    },
    {
      category: "服饰鞋包",
      productName: "栖木防泼水通勤双肩包",
      productFeatures: ["15.6英寸电脑仓", "防泼水面料", "隐藏拉链"],
      sellingPoints: "分层收纳清楚，背负轻松，外观简洁",
      targetAudience: "通勤上班族与大学生",
      usageScenarios: "日常通勤、短途出差和校园上课",
    },
    {
      category: "汽车用品",
      productName: "途安车载磁吸支架",
      productFeatures: ["出风口夹", "360°旋转", "强磁吸附"],
      sellingPoints: "单手取放方便，视角可调，不挡出风口",
      targetAudience: "经常开车通勤和跑长途的车主",
      usageScenarios: "导航、网约车接单和家庭自驾",
    },
    {
      category: "园艺家居",
      productName: "青禾自动滴灌花盆",
      productFeatures: ["3L水箱", "定时滴灌", "可拆卸托盘"],
      sellingPoints: "自动补水，减少忘浇，清洁打理方便",
      targetAudience: "喜欢绿植但经常出差的都市青年",
      usageScenarios: "办公室桌面、阳台和短途出差期间",
    },
  ],
};

const VIDEO_TYPES = [
  "剧情带货",
  "黄金3秒",
  "千川硬广",
  "前后对比",
  "痛点开头",
  "素人KOC分享",
  "口播介绍产品",
] as const;

const STYLES = [
  "手机UGC风格",
  "专业广告风格",
  "电影质感风格",
  "生活记录风格",
  "复古胶片风格",
  "清新日系风格",
] as const;

const SCENES = [
  "室内家居环境",
  "户外街道/城市",
  "现代办公室",
  "咖啡厅或餐厅",
  "自然风光/公园",
  "摄影棚或纯色背景",
  "商场或店铺",
] as const;

const MARKETS = [
  { market: "中国大陆", spokenLanguage: "普通话" },
  { market: "北美（美国/加拿大）", spokenLanguage: "英语" },
  { market: "拉丁美洲（西语区）", spokenLanguage: "西班牙语" },
  { market: "中国大陆", spokenLanguage: "英语" },
  { market: "东南亚（印尼/马来等）", spokenLanguage: "印尼语/马来语" },
  { market: "__custom__", spokenLanguage: "__custom__" },
  { market: "巴西（葡语区）", spokenLanguage: "葡萄牙语" },
] as const;

function character(
  patch: Partial<CompatCharacterData> = {},
): CompatCharacterData {
  return {
    count: "",
    gender: "",
    age: "",
    occupation: "",
    clothing: "",
    appearance: "",
    voice: "",
    ...patch,
  };
}

const CHARACTERS = {
  singleWoman: character({
    count: "单人出镜",
    gender: "女性",
    age: "约25-35岁的中青年",
    occupation: "美妆/时尚博主",
    clothing: "休闲装（T恤+牛仔裤）",
    appearance: "短发，戴细框眼镜，神情自然",
  }),
  singleMan: character({
    count: "单人出镜",
    gender: "男性",
    age: "约35-50岁的中年人",
    occupation: "白领/上班族",
    clothing: "职业装（衬衫+西裤/裙装）",
    appearance: "干净短发，面部轮廓清晰，动作沉稳",
  }),
  double: character({
    count: "双人出镜",
    gender: "不限",
    age: "约18-25岁的青年",
    occupation: "学生",
    clothing: "运动装（运动上衣+运动裤）",
    appearance:
      "两位年轻人自然淡妆，发型和服装颜色明显不同，互动亲切但不遮挡产品，保持真实肤质。",
    voice:
      "年轻清亮的女声与温和男声交替说话，普通话标准，节奏明快，贴近日常交流。",
  }),
  none: character({
    count: "无人物出镜（纯产品展示）",
  }),
  senior: character({
    count: "单人出镜",
    gender: "男性",
    age: "约65岁以上的老年人",
    occupation: "退休人士",
    clothing: "休闲装（T恤+牛仔裤）",
    appearance:
      "银白短发，面部有自然皱纹和老年斑，神态和蔼，穿着整洁舒适，手指关节清晰，真实还原年龄质感。",
    voice:
      "沉稳温和的老年男声，普通话清晰，语速稍慢，句间留有自然停顿。",
  }),
  custom: character({
    count: "单人出镜",
    gender: "女性",
    age: "约18-25岁的青年",
    occupation: "__custom__",
    clothing: "__custom__",
    appearance: "自然长发，浅色上衣，表情放松",
  }),
  multi: character({
    count: "多人出镜（3人及以上）",
    gender: "不限",
    age: "约25-35岁的中青年",
    occupation: "自由职业者",
    clothing: "时尚潮流穿搭",
    appearance:
      "三位成年人自然站立，面部特征、发型、身高和服装颜色各不相同，彼此互动但不争抢主体，手部与肢体结构自然。",
  }),
  child: character({
    count: "单人出镜",
    gender: "",
    age: "约6-12岁的儿童",
    occupation: "学生",
    clothing: "休闲装（T恤+牛仔裤）",
    appearance: "齐肩短发，笑容自然，动作活泼但不过度夸张",
  }),
};

function common(
  index: number,
  options: { duration?: number; characterData?: CompatCharacterData } = {},
) {
  const market = MARKETS[index % MARKETS.length];
  return {
    duration: options.duration ?? [5, 15, 30, 60, 120, 15][index % 6],
    videoType: VIDEO_TYPES[index % VIDEO_TYPES.length],
    scene: SCENES[index % SCENES.length],
    characterData: options.characterData ?? CHARACTERS.singleWoman,
    shootingStyle: STYLES[index % STYLES.length],
    market: market.market,
    spokenLanguage: market.spokenLanguage,
  };
}

function product(split: "train" | "dev" | "held_out", index: number) {
  return PRODUCTS[split][index % PRODUCTS[split].length];
}

function productFields(
  split: "train" | "dev" | "held_out",
  index: number,
): Omit<ProductScenario, "category"> {
  const item = product(split, index);
  return {
    productName: item.productName,
    productFeatures: [...item.productFeatures],
    sellingPoints: item.sellingPoints,
    targetAudience: item.targetAudience,
    usageScenarios: item.usageScenarios,
  };
}

function audioProductFields(
  split: "train" | "dev" | "held_out",
  index: number,
): Pick<
  ProductScenario,
  "productName" | "sellingPoints" | "targetAudience" | "usageScenarios"
> {
  const item = productFields(split, index);
  return {
    productName: item.productName,
    sellingPoints: item.sellingPoints,
    targetAudience: item.targetAudience,
    usageScenarios: item.usageScenarios,
  };
}

function constraintsProductFields(
  split: "train" | "dev" | "held_out",
  index: number,
): Pick<
  ProductScenario,
  | "productName"
  | "productFeatures"
  | "sellingPoints"
  | "targetAudience"
> {
  const item = productFields(split, index);
  return {
    productName: item.productName,
    productFeatures: item.productFeatures,
    sellingPoints: item.sellingPoints,
    targetAudience: item.targetAudience,
  };
}

function audioCommon(
  index: number,
  options: { duration?: number; characterData?: CompatCharacterData } = {},
) {
  const { scene: _scene, ...rest } = common(index, options);
  return rest;
}

function tag(...variables: string[]): string[] {
  return variables;
}

function buildCharacterSamples(): Array<{
  split: "train" | "dev" | "held_out";
  request: CharacterRequest;
  variables: string[];
}> {
  const train: CharacterRequest[] = [
    {
      characterData: CHARACTERS.singleWoman,
      videoType: "黄金3秒",
      scene: "室内家居环境",
      shootingStyle: "手机UGC风格",
      duration: 5,
      market: "中国大陆",
      spokenLanguage: "普通话",
    },
    {
      characterData: CHARACTERS.double,
      videoType: "剧情带货",
      scene: "咖啡厅或餐厅",
      shootingStyle: "生活记录风格",
      duration: 15,
      market: "北美（美国/加拿大）",
      spokenLanguage: "英语",
    },
    {
      characterData: CHARACTERS.none,
      videoType: "千川硬广",
      scene: "摄影棚或纯色背景",
      shootingStyle: "专业广告风格",
      duration: 30,
      market: "中国大陆",
      spokenLanguage: "普通话",
    },
    {
      characterData: CHARACTERS.senior,
      videoType: "素人KOC分享",
      scene: "自然风光/公园",
      shootingStyle: "清新日系风格",
      duration: 60,
      market: "巴西（葡语区）",
      spokenLanguage: "葡萄牙语",
    },
    {
      characterData: CHARACTERS.custom,
      videoType: "口播介绍产品",
      scene: "现代办公室",
      shootingStyle: "电影质感风格",
      duration: 120,
      market: "中国大陆",
      spokenLanguage: "英语",
    },
    {
      characterData: { ...CHARACTERS.multi, appearance: LONG_APPEARANCE },
      videoType: "痛点开头",
      scene: "商场或店铺",
      shootingStyle: "复古胶片风格",
      duration: 15,
      market: "东南亚（印尼/马来等）",
      spokenLanguage: "印尼语/马来语",
    },
  ];
  const dev: CharacterRequest[] = [
    {
      characterData: CHARACTERS.singleMan,
      videoType: "前后对比",
      scene: "室内家居环境",
      shootingStyle: "手机UGC风格",
      duration: 15,
      market: "中国大陆",
      spokenLanguage: "普通话",
    },
    {
      characterData: CHARACTERS.double,
      videoType: "剧情带货",
      scene: "户外街道/城市",
      shootingStyle: "专业广告风格",
      duration: 30,
      market: "北美（美国/加拿大）",
      spokenLanguage: "英语",
    },
    {
      characterData: CHARACTERS.none,
      videoType: "千川硬广",
      scene: "摄影棚或纯色背景",
      shootingStyle: "电影质感风格",
      duration: 120,
      market: "拉丁美洲（西语区）",
      spokenLanguage: "西班牙语",
    },
    {
      characterData: CHARACTERS.custom,
      videoType: "黄金3秒",
      scene: "__custom__",
      shootingStyle: "清新日系风格",
      duration: 5,
      market: "中国大陆",
      spokenLanguage: "普通话",
    },
  ];
  const heldOut: CharacterRequest[] = [
    {
      characterData: CHARACTERS.singleWoman,
      videoType: "痛点开头",
      scene: "现代办公室",
      shootingStyle: "手机UGC风格",
      duration: 5,
      market: "东南亚（印尼/马来等）",
      spokenLanguage: "印尼语/马来语",
    },
    {
      characterData: CHARACTERS.double,
      videoType: "前后对比",
      scene: "室内家居环境",
      shootingStyle: "生活记录风格",
      duration: 15,
      market: "北美（美国/加拿大）",
      spokenLanguage: "英语",
    },
    {
      characterData: CHARACTERS.none,
      videoType: "素人KOC分享",
      scene: "摄影棚或纯色背景",
      shootingStyle: "专业广告风格",
      duration: 30,
      market: "中国大陆",
      spokenLanguage: "普通话",
    },
    {
      characterData: CHARACTERS.senior,
      videoType: "剧情带货",
      scene: "自然风光/公园",
      shootingStyle: "电影质感风格",
      duration: 60,
      market: "巴西（葡语区）",
      spokenLanguage: "葡萄牙语",
    },
    {
      characterData: { ...CHARACTERS.multi, appearance: LONG_APPEARANCE },
      videoType: "口播介绍产品",
      scene: "咖啡厅或餐厅",
      shootingStyle: "复古胶片风格",
      duration: 120,
      market: "中国大陆",
      spokenLanguage: "英语",
    },
    {
      characterData: {
        ...CHARACTERS.singleWoman,
        appearance: LONG_APPEARANCE,
        voice: LONG_VOICE,
      },
      videoType: "黄金3秒",
      scene: "户外街道/城市",
      shootingStyle: "清新日系风格",
      duration: 15,
      market: "__custom__",
      spokenLanguage: "__custom__",
    },
    {
      characterData: CHARACTERS.custom,
      videoType: "千川硬广",
      scene: "商场或店铺",
      shootingStyle: "手机UGC风格",
      duration: 30,
      market: "拉丁美洲（西语区）",
      spokenLanguage: "西班牙语",
    },
    {
      characterData: CHARACTERS.child,
      videoType: "剧情带货",
      scene: "室内家居环境",
      shootingStyle: "生活记录风格",
      duration: 15,
      market: "中国大陆",
      spokenLanguage: "普通话",
    },
    {
      characterData: CHARACTERS.multi,
      videoType: "前后对比",
      scene: "户外街道/城市",
      shootingStyle: "专业广告风格",
      duration: 60,
      market: "东南亚（印尼/马来等）",
      spokenLanguage: "印尼语/马来语",
    },
    {
      characterData: CHARACTERS.none,
      videoType: "痛点开头",
      scene: "摄影棚或纯色背景",
      shootingStyle: "电影质感风格",
      duration: 120,
      market: "中国大陆",
      spokenLanguage: "英语",
    },
    {
      characterData: {
        ...CHARACTERS.double,
        appearance: LONG_APPEARANCE,
        voice: LONG_VOICE,
      },
      videoType: "素人KOC分享",
      scene: "自然风光/公园",
      shootingStyle: "复古胶片风格",
      duration: 5,
      market: "巴西（葡语区）",
      spokenLanguage: "葡萄牙语",
    },
    {
      characterData: CHARACTERS.singleMan,
      videoType: "口播介绍产品",
      scene: "__custom__",
      shootingStyle: "清新日系风格",
      duration: 15,
      market: "__custom__",
      spokenLanguage: "法语",
    },
  ];

  return [
    ...train.map((request, index) => ({
      split: "train" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `videoType=${request.videoType}`,
        `character=${request.characterData.count || "unspecified"}`,
        `market=${request.market}`,
        `language=${request.spokenLanguage}`,
      ),
    })),
    ...dev.map((request, index) => ({
      split: "dev" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `videoType=${request.videoType}`,
        `character=${request.characterData.count || "unspecified"}`,
        `market=${request.market}`,
        `language=${request.spokenLanguage}`,
      ),
    })),
    ...heldOut.map((request, index) => ({
      split: "held_out" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `videoType=${request.videoType}`,
        `character=${request.characterData.count || "unspecified"}`,
        `market=${request.market}`,
        `language=${request.spokenLanguage}`,
      ),
    })),
  ];
}

function buildTimelineSamples(): Array<{
  split: "train" | "dev" | "held_out";
  request: TimelineRequest;
  variables: string[];
}> {
  const train: TimelineRequest[] = [
    (() => {
      const base = common(0, {
        duration: 5,
        characterData: CHARACTERS.singleWoman,
      });
      const item = productFields("train", 1);
      return {
        ...base,
        ...item,
        timelineInstruction: "",
      };
    })(),
    (() => {
      const base = common(7, {
        duration: 15,
        characterData: CHARACTERS.double,
      });
      const item = productFields("train", 2);
      return {
        ...base,
        ...item,
        productFeatures: [],
        sellingPoints: "",
        usageScenarios: "",
        timelineInstruction:
          "前3秒先拍深夜冲泡时手忙脚乱的痛点，中段展示一键操作和稳定温度，结尾自然收束。",
      };
    })(),
    (() => {
      const base = common(2, {
        duration: 30,
        characterData: CHARACTERS.singleMan,
      });
      const item = productFields("train", 3);
      return {
        ...base,
        ...item,
        productFeatures: ["防水机身", "三档亮度", "折叠挂钩"],
        sellingPoints: "一灯多用，折叠后不占空间，户外和应急都方便",
        timelineInstruction: "",
      };
    })(),
    (() => {
      const base = common(5, {
        duration: 60,
        characterData: CHARACTERS.senior,
      });
      const item = productFields("train", 0);
      return {
        ...base,
        ...item,
        sellingPoints: LONG_SELLING,
        targetAudience: LONG_AUDIENCE,
        usageScenarios: LONG_USAGE,
        timelineInstruction: LONG_INSTRUCTION,
      };
    })(),
    (() => {
      const base = common(11, {
        duration: 120,
        characterData: CHARACTERS.custom,
      });
      const item = productFields("train", 1);
      return {
        ...base,
        ...item,
        productFeatures: [],
        sellingPoints: "",
        usageScenarios: "办公室下午茶、健身后和周末出游",
        timelineInstruction:
          "按准备、制作、品尝、收尾四段推进，每段都保持同一桌面和同一杯子。",
      };
    })(),
    (() => {
      const base = common(13, {
        duration: 15,
        characterData: CHARACTERS.none,
      });
      return {
        ...base,
        productName: "便携小风扇",
        productFeatures: [],
        sellingPoints: "",
        targetAudience: "",
        usageScenarios: "",
        timelineInstruction: "",
      };
    })(),
  ];
  const dev: TimelineRequest[] = [
    (() => {
      const base = common(0, {
        duration: 15,
        characterData: CHARACTERS.singleWoman,
      });
      return { ...base, ...productFields("dev", 0), timelineInstruction: "" };
    })(),
    (() => {
      const base = common(9, {
        duration: 30,
        characterData: CHARACTERS.double,
      });
      return {
        ...base,
        ...productFields("dev", 1),
        productFeatures: [],
        sellingPoints: "",
        timelineInstruction: "",
      };
    })(),
    (() => {
      const base = common(4, {
        duration: 120,
        characterData: CHARACTERS.none,
      });
      const item = productFields("dev", 2);
      return {
        ...base,
        ...item,
        sellingPoints: `${item.sellingPoints}；${LONG_SELLING}`,
        targetAudience: LONG_AUDIENCE,
        usageScenarios: LONG_USAGE,
        timelineInstruction: LONG_INSTRUCTION,
      };
    })(),
    (() => {
      const base = common(3, {
        duration: 5,
        characterData: CHARACTERS.custom,
      });
      return {
        ...base,
        ...productFields("dev", 3),
        scene: "__custom__",
        timelineInstruction: "只做一个连续动作，结尾定格在产品细节。",
      };
    })(),
  ];
  const heldOut: TimelineRequest[] = Array.from({ length: 12 }, (_, index) => {
    const category = index % 4;
    const variant = index % 6;
    const item = productFields("held_out", category);
    const base = common(index + 17, {
      duration: [5, 15, 30, 60, 120, 15][variant],
      characterData: [
        CHARACTERS.singleWoman,
        CHARACTERS.double,
        CHARACTERS.none,
        CHARACTERS.senior,
        { ...CHARACTERS.multi, appearance: LONG_APPEARANCE },
        CHARACTERS.custom,
      ][variant],
    });
    const baseWithInstruction: Omit<TimelineRequest, keyof typeof item> = {
      ...base,
      timelineInstruction: "",
    };
    const override =
      variant === 1
        ? {
            productFeatures: [],
            sellingPoints: "",
            usageScenarios: "",
            timelineInstruction:
              "0-2秒先呈现用户痛点，2-5秒展示产品加入过程，结尾给出自然行动引导。",
          }
        : variant === 3
          ? {
              sellingPoints: `${item.sellingPoints}；${LONG_SELLING}`,
              targetAudience: LONG_AUDIENCE,
              usageScenarios: variant % 2 === 0 ? "" : LONG_USAGE,
              timelineInstruction: LONG_INSTRUCTION,
            }
          : variant === 4
            ? {
                productFeatures: [...item.productFeatures, "可拆洗结构"],
                sellingPoints: `${item.sellingPoints}；${LONG_SELLING}`,
                usageScenarios: LONG_USAGE,
                timelineInstruction:
                  "开头直接给结果，中段拆解三个细节，结尾用一个完整动作收束。",
              }
            : variant === 5
              ? {
                  productFeatures: [],
                  sellingPoints: "",
                  usageScenarios: item.usageScenarios,
                  timelineInstruction:
                    "一镜到底，先拍产品全景，再拍手部操作特写，最后回到产品与人物的关系。",
                }
              : {};
    return { ...baseWithInstruction, ...item, ...override };
  });

  return [
    ...train.map((request) => ({
      split: "train" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.train.find((p) => p.productName === request.productName)?.category ?? "custom"}`,
        `features=${request.productFeatures.length}`,
        `selling=${request.sellingPoints ? "nonempty" : "empty"}`,
        `usage=${request.usageScenarios ? "nonempty" : "empty"}`,
        `instruction=${request.timelineInstruction ? "nonempty" : "empty"}`,
      ),
    })),
    ...dev.map((request) => ({
      split: "dev" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.dev.find((p) => p.productName === request.productName)?.category ?? "custom"}`,
        `features=${request.productFeatures.length}`,
        `instruction=${request.timelineInstruction ? "nonempty" : "empty"}`,
      ),
    })),
    ...heldOut.map((request, index) => ({
      split: "held_out" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.held_out[index % 4].category}`,
        `features=${request.productFeatures.length}`,
        `selling=${request.sellingPoints ? "nonempty" : "empty"}`,
        `usage=${request.usageScenarios ? "nonempty" : "empty"}`,
        `instruction=${request.timelineInstruction ? "nonempty" : "empty"}`,
      ),
    })),
  ];
}

function buildAudioSamples(): Array<{
  split: "train" | "dev" | "held_out";
  request: AudioRequest;
  variables: string[];
}> {
  const train: AudioRequest[] = [
    (() => {
      const base = audioCommon(0, {
        duration: 15,
        characterData: CHARACTERS.singleWoman,
      });
      return { ...base, ...audioProductFields("train", 0) };
    })(),
    (() => {
      const base = audioCommon(7, {
        duration: 5,
        characterData: CHARACTERS.none,
      });
      return {
        ...base,
        ...audioProductFields("train", 1),
        usageScenarios: "",
      };
    })(),
    (() => {
      const base = audioCommon(2, {
        duration: 30,
        characterData: CHARACTERS.double,
      });
      return {
        ...base,
        ...audioProductFields("train", 2),
        sellingPoints: "",
        targetAudience: "",
      };
    })(),
    (() => {
      const base = audioCommon(5, {
        duration: 60,
        characterData: CHARACTERS.senior,
      });
      return {
        ...base,
        ...audioProductFields("train", 3),
        sellingPoints: LONG_SELLING,
        targetAudience: LONG_AUDIENCE,
        usageScenarios: LONG_USAGE,
      };
    })(),
    (() => {
      const base = audioCommon(11, {
        duration: 120,
        characterData: { ...CHARACTERS.singleWoman, voice: LONG_VOICE },
      });
      return { ...base, ...audioProductFields("train", 0) };
    })(),
    (() => {
      const base = audioCommon(3, {
        duration: 15,
        characterData: CHARACTERS.custom,
      });
      return {
        ...base,
        ...audioProductFields("train", 1),
        targetAudience: "",
        usageScenarios: "",
      };
    })(),
  ];
  const dev: AudioRequest[] = [
    (() => {
      const base = audioCommon(0, {
        duration: 15,
        characterData: CHARACTERS.singleWoman,
      });
      return { ...base, ...audioProductFields("dev", 0) };
    })(),
    (() => {
      const base = audioCommon(8, {
        duration: 30,
        characterData: CHARACTERS.double,
      });
      return {
        ...base,
        ...audioProductFields("dev", 1),
        usageScenarios: "",
      };
    })(),
    (() => {
      const base = audioCommon(4, {
        duration: 120,
        characterData: CHARACTERS.none,
      });
      return {
        ...base,
        ...audioProductFields("dev", 2),
        sellingPoints: LONG_SELLING,
        targetAudience: LONG_AUDIENCE,
        usageScenarios: LONG_USAGE,
      };
    })(),
    (() => {
      const base = audioCommon(3, {
        duration: 5,
        characterData: CHARACTERS.child,
      });
      return { ...base, ...audioProductFields("dev", 3) };
    })(),
  ];
  const heldOut: AudioRequest[] = Array.from({ length: 12 }, (_, index) => {
    const item = audioProductFields("held_out", index % 4);
    const variant = index % 6;
    const base = audioCommon(index + 19, {
      duration: [5, 15, 30, 60, 120, 15][variant],
      characterData: [
        CHARACTERS.singleWoman,
        CHARACTERS.double,
        CHARACTERS.none,
        CHARACTERS.senior,
        CHARACTERS.multi,
        CHARACTERS.custom,
      ][variant],
    });
    const override =
      variant === 1
        ? { sellingPoints: "", targetAudience: "", usageScenarios: "" }
        : variant === 2
          ? { usageScenarios: "" }
          : variant === 3
            ? {
                sellingPoints: `${item.sellingPoints}；${LONG_SELLING}`,
                targetAudience: LONG_AUDIENCE,
                usageScenarios: LONG_USAGE,
              }
            : variant === 5
              ? { targetAudience: "", usageScenarios: "" }
              : {};
    return { ...base, ...item, ...override };
  });

  return [
    ...train.map((request, index) => ({
      split: "train" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.train[index % 4].category}`,
        `selling=${request.sellingPoints ? "nonempty" : "empty"}`,
        `usage=${request.usageScenarios ? "nonempty" : "empty"}`,
      ),
    })),
    ...dev.map((request, index) => ({
      split: "dev" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.dev[index].category}`,
        `usage=${request.usageScenarios ? "nonempty" : "empty"}`,
      ),
    })),
    ...heldOut.map((request, index) => ({
      split: "held_out" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.held_out[index % 4].category}`,
        `selling=${request.sellingPoints ? "nonempty" : "empty"}`,
        `usage=${request.usageScenarios ? "nonempty" : "empty"}`,
      ),
    })),
  ];
}

function buildConstraintsSamples(): Array<{
  split: "train" | "dev" | "held_out";
  request: ConstraintsRequest;
  variables: string[];
}> {
  const train: ConstraintsRequest[] = [
    (() => {
      const base = common(0, {
        duration: 15,
        characterData: CHARACTERS.singleWoman,
      });
      return {
        ...base,
        ...constraintsProductFields("train", 0),
        productFeatures: [],
      };
    })(),
    (() => {
      const base = common(7, {
        duration: 5,
        characterData: CHARACTERS.none,
      });
      return { ...base, ...constraintsProductFields("train", 1) };
    })(),
    (() => {
      const base = common(2, {
        duration: 30,
        characterData: CHARACTERS.double,
      });
      return {
        ...base,
        ...constraintsProductFields("train", 2),
        scene: "现代办公室",
        sellingPoints: "",
        targetAudience: "",
      };
    })(),
    (() => {
      const base = common(5, {
        duration: 60,
        characterData: CHARACTERS.senior,
      });
      return {
        ...base,
        ...constraintsProductFields("train", 3),
        sellingPoints: LONG_SELLING,
        targetAudience: LONG_AUDIENCE,
      };
    })(),
    (() => {
      const base = common(11, {
        duration: 120,
        characterData: CHARACTERS.multi,
      });
      const item = constraintsProductFields("train", 1);
      return {
        ...base,
        ...item,
        productFeatures: [...item.productFeatures, "透明杯身", "防滑杯套"],
        scene: "__custom__",
      };
    })(),
    (() => {
      const base = common(3, {
        duration: 15,
        characterData: CHARACTERS.custom,
      });
      return {
        ...base,
        ...constraintsProductFields("train", 0),
        scene: "",
      };
    })(),
  ];
  const dev: ConstraintsRequest[] = [
    (() => {
      const base = common(0, {
        duration: 15,
        characterData: CHARACTERS.singleWoman,
      });
      return { ...base, ...constraintsProductFields("dev", 0) };
    })(),
    (() => {
      const base = common(8, {
        duration: 30,
        characterData: CHARACTERS.double,
      });
      return {
        ...base,
        ...constraintsProductFields("dev", 1),
        productFeatures: [],
        sellingPoints: "",
      };
    })(),
    (() => {
      const base = common(4, {
        duration: 120,
        characterData: CHARACTERS.none,
      });
      return {
        ...base,
        ...constraintsProductFields("dev", 2),
        sellingPoints: LONG_SELLING,
        targetAudience: LONG_AUDIENCE,
        scene: "摄影棚或纯色背景",
      };
    })(),
    (() => {
      const base = common(3, {
        duration: 5,
        characterData: CHARACTERS.child,
      });
      return {
        ...base,
        ...constraintsProductFields("dev", 3),
        scene: "户外街道/城市",
      };
    })(),
  ];
  const heldOut: ConstraintsRequest[] = Array.from({ length: 12 }, (_, index) => {
    const item = constraintsProductFields("held_out", index % 4);
    const variant = index % 6;
    const base = common(index + 23, {
      duration: [5, 15, 30, 60, 120, 15][variant],
      characterData: [
        CHARACTERS.singleWoman,
        CHARACTERS.double,
        CHARACTERS.none,
        CHARACTERS.senior,
        CHARACTERS.multi,
        CHARACTERS.custom,
      ][variant],
    });
    const override =
      variant === 1
        ? {
            productFeatures: [],
            sellingPoints: "",
            targetAudience: "",
            scene: "__custom__",
          }
        : variant === 2
          ? {
              scene: "摄影棚或纯色背景",
              productFeatures: [...item.productFeatures, "高反光金属边框"],
            }
          : variant === 3
            ? {
                sellingPoints: `${item.sellingPoints}；${LONG_SELLING}`,
                targetAudience: LONG_AUDIENCE,
                scene: "自然风光/公园",
              }
            : variant === 4
              ? {
                  productFeatures: [...item.productFeatures, "透明外壳", "细小Logo"],
                  scene: "商场或店铺",
                }
              : variant === 5
                ? {
                    scene: "",
                    productFeatures: [],
                  }
                : {};
    return { ...base, ...item, ...override };
  });

  return [
    ...train.map((request, index) => ({
      split: "train" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.train[index % 4].category}`,
        `character=${request.characterData.count || "unspecified"}`,
        `features=${request.productFeatures.length}`,
        `scene=${request.scene || "empty"}`,
      ),
    })),
    ...dev.map((request, index) => ({
      split: "dev" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.dev[index].category}`,
        `character=${request.characterData.count || "unspecified"}`,
        `features=${request.productFeatures.length}`,
        `scene=${request.scene || "empty"}`,
      ),
    })),
    ...heldOut.map((request, index) => ({
      split: "held_out" as const,
      request,
      variables: tag(
        `duration=${request.duration}`,
        `productCategory=${PRODUCTS.held_out[index % 4].category}`,
        `character=${request.characterData.count || "unspecified"}`,
        `features=${request.productFeatures.length}`,
        `scene=${request.scene || "empty"}`,
      ),
    })),
  ];
}

function baselineRequest(api: CompatApi): CompatRequest {
  if (api === "character") {
    return {
      characterData: CHARACTERS.singleWoman,
      videoType: "剧情带货",
      scene: "室内家居环境",
      shootingStyle: "手机UGC风格",
      duration: 15,
      market: "中国大陆",
      spokenLanguage: "普通话",
    };
  }
  const base = common(0, {
    duration: 15,
    characterData: CHARACTERS.singleWoman,
  });
  if (api === "timeline") {
    return {
      ...base,
      ...productFields("train", 0),
      timelineInstruction: "",
    };
  }
  if (api === "audio") {
    const { scene: _scene, ...audioBase } = base;
    return {
      ...audioBase,
      ...audioProductFields("train", 0),
    };
  }
  return {
    ...base,
    ...constraintsProductFields("train", 0),
  };
}

function samplesForApi(
  api: CompatApi,
): Array<{
  split: "train" | "dev" | "held_out";
  request: CompatRequest;
  variables: string[];
}> {
  switch (api) {
    case "character":
      return buildCharacterSamples();
    case "timeline":
      return buildTimelineSamples();
    case "audio":
      return buildAudioSamples();
    case "constraints":
      return buildConstraintsSamples();
  }
}

export function buildSamplingMatrix(): PlannedSample[] {
  const apis: CompatApi[] = [
    "character",
    "timeline",
    "audio",
    "constraints",
  ];
  const perApi = new Map<CompatApi, PlannedSample[]>();

  for (const api of apis) {
    const list: PlannedSample[] = [];
    const baseline = baselineRequest(api);
    for (let index = 1; index <= 2; index += 1) {
      list.push({
        id: `${api}-baseline-${String(index).padStart(2, "0")}`,
        api,
        endpoint: ENDPOINTS[api],
        split: "baseline",
        order: 0,
        sealed: false,
        variables: ["fixed-baseline-input", `repeat=${index}`],
        request: baseline,
      });
    }

    const samples = samplesForApi(api);
    const train = samples.filter((sample) => sample.split === "train");
    const dev = samples.filter((sample) => sample.split === "dev");
    const heldOut = samples.filter((sample) => sample.split === "held_out");
    if (train.length !== 6 || dev.length !== 4 || heldOut.length !== 12) {
      throw new Error(
        `unexpected matrix counts for ${api}: train=${train.length}, dev=${dev.length}, held_out=${heldOut.length}`,
      );
    }

    for (const [index, sample] of train.entries()) {
      list.push({
        id: `${api}-train-${String(index + 1).padStart(2, "0")}`,
        api,
        endpoint: ENDPOINTS[api],
        split: "train",
        order: 0,
        sealed: false,
        variables: sample.variables,
        request: sample.request,
      });
    }
    for (const [index, sample] of dev.entries()) {
      list.push({
        id: `${api}-dev-${String(index + 1).padStart(2, "0")}`,
        api,
        endpoint: ENDPOINTS[api],
        split: "dev",
        order: 0,
        sealed: false,
        variables: sample.variables,
        request: sample.request,
      });
    }
    const heldOutIds: string[] = [];
    for (const [index, sample] of heldOut.entries()) {
      const id = `${api}-heldout-${String(index + 1).padStart(2, "0")}`;
      heldOutIds.push(id);
      list.push({
        id,
        api,
        endpoint: ENDPOINTS[api],
        split: "held_out",
        order: 0,
        sealed: true,
        variables: sample.variables,
        request: sample.request,
      });
    }
    for (let index = 0; index < 8; index += 1) {
      const sourceId = heldOutIds[index];
      const source = list.find((sample) => sample.id === sourceId)!;
      list.push({
        id: `${api}-repeat-${String(index + 1).padStart(2, "0")}`,
        api,
        endpoint: ENDPOINTS[api],
        split: "repeat",
        order: 0,
        sealed: true,
        repeatOf: sourceId,
        variables: [
          `repeatOf=${sourceId}`,
          "sealed-until-stage-5",
          ...source.variables,
        ],
        request: source.request,
      });
    }
    perApi.set(api, list);
  }

  const ordered: PlannedSample[] = [];
  const splitOrder: SampleSplit[] = [
    "baseline",
    "train",
    "dev",
    "held_out",
    "repeat",
  ];
  for (const split of splitOrder) {
    for (const api of apis) {
      for (const sample of perApi.get(api)!) {
        if (sample.split === split) ordered.push(sample);
      }
    }
  }
  return ordered.map((sample, index) => ({ ...sample, order: index + 1 }));
}

export function matrixSummary(matrix: PlannedSample[]) {
  const byApi: Record<string, number> = {};
  const bySplit: Record<string, number> = {};
  const byApiSplit: Record<string, Record<string, number>> = {};
  for (const sample of matrix) {
    byApi[sample.api] = (byApi[sample.api] ?? 0) + 1;
    bySplit[sample.split] = (bySplit[sample.split] ?? 0) + 1;
    byApiSplit[sample.api] ??= {};
    byApiSplit[sample.api][sample.split] =
      (byApiSplit[sample.api][sample.split] ?? 0) + 1;
  }
  return { total: matrix.length, byApi, bySplit, byApiSplit };
}

export function validateSamplingMatrix(matrix: PlannedSample[]): void {
  const summary = matrixSummary(matrix);
  if (summary.total !== 128) {
    throw new Error(`sampling matrix must contain 128 samples, got ${summary.total}`);
  }
  for (const api of ["character", "timeline", "audio", "constraints"]) {
    if (summary.byApi[api] !== 32) {
      throw new Error(`sampling matrix must contain 32 ${api} samples`);
    }
    const expected: Record<string, number> = {
      baseline: 2,
      train: 6,
      dev: 4,
      held_out: 12,
      repeat: 8,
    };
    for (const [split, count] of Object.entries(expected)) {
      const actual = summary.byApiSplit[api][split] ?? 0;
      if (actual !== count) {
        throw new Error(
          `${api}/${split} must contain ${count} samples, got ${actual}`,
        );
      }
    }
  }

  const ids = new Set<string>();
  for (const sample of matrix) {
    if (ids.has(sample.id)) throw new Error(`duplicate sample id: ${sample.id}`);
    ids.add(sample.id);
  }
  for (const sample of matrix) {
    if (sample.split === "repeat") {
      if (!sample.repeatOf || !ids.has(sample.repeatOf)) {
        throw new Error(`repeat sample ${sample.id} has invalid repeatOf`);
      }
    }
  }

  const splitProductNames = new Map<string, Set<string>>();
  for (const split of ["train", "dev", "held_out"]) {
    const names = new Set<string>();
    for (const sample of matrix.filter((item) => item.split === split)) {
      if ("productName" in sample.request) {
        names.add(sample.request.productName);
      }
    }
    splitProductNames.set(split, names);
  }
  for (const [left, right] of [
    ["train", "dev"],
    ["train", "held_out"],
    ["dev", "held_out"],
  ] as const) {
    const overlap = [...splitProductNames.get(left)!].filter((name) =>
      splitProductNames.get(right)!.has(name),
    );
    if (overlap.length > 0) {
      throw new Error(
        `product names overlap between ${left} and ${right}: ${overlap.join(", ")}`,
      );
    }
  }
}
