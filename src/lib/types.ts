export interface CharacterData {
  count: string;
  gender: string;
  age: string;
  occupation: string;
  clothing: string;
  appearance: string;
  voice: string;
}

export interface TimelineSegment {
  id: string;
  startTime: string;
  endTime: string;
  action: string;
  preEmotion?: string;
  dialogue: string;
  postEmotion?: string;
}

export interface WizardData {
  duration: number;
  aspectRatio: string;
  videoType: string;
  market: string;
  spokenLanguage: string;
  scene: string;
  characterData: CharacterData;
  cameraPosition: string;
  shootingStyle: string;
  productName: string;
  productImage: string | null;
  productFeatures: string[];
  sellingPoints: string;
  targetAudience: string;
  usageScenarios: string;
  timeline: TimelineSegment[];
  timelineInstruction: string;
  optimizedSellingPoints: string;
  optimizedUsageScenario: string;
  voiceDescription: string;
  lipSync: boolean;
  ambientSound: string;
  avoidIssues: string[];
  consistencyRequirements: string;
}

export interface Option {
  label: string;
  value: string;
  desc?: string;
}

export type UpdateData = <K extends keyof WizardData>(
  key: K,
  value: WizardData[K],
) => void;
