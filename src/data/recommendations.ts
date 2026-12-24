export type TimeSlotId = 'morning' | 'afternoon' | 'evening' | 'night';

export interface TimeSlotRecommendation {
  id: TimeSlotId;
  label: string;
  tagline: string;
  discColor: string;
  songIds: string[];
}

/**
 * 按设备时间自动推荐曲池（独立配置文件：想增减某个时段的推荐曲，直接改这里即可）
 */
export const TIME_SLOT_RECOMMENDATIONS: Record<TimeSlotId, TimeSlotRecommendation> = {
  morning: {
    id: 'morning',
    label: '清晨时刻',
    tagline: '神清气爽，用一首明快的小曲唤醒气息',
    discColor: 'conic-gradient(from 0deg, #f59e0b, #fbbf24, #38bdf8, #f59e0b)',
    songIds: [
      'vivaldi-spring',
      'humoresque-dvorak',
      'ode-to-joy',
      'o-sole-mio',
      'two-tigers',
      'little-bee',
      'oh-susanna-book',
    ],
  },
  afternoon: {
    id: 'afternoon',
    label: '午后时光',
    tagline: '阳光正好，练一首舒展优雅的经典旋律',
    discColor: 'conic-gradient(from 0deg, #fb7185, #f59e0b, #14b8a6, #fb7185)',
    songIds: [
      'canon-in-d',
      'salut-damour',
      'blue-danube',
      'jasmine-flower',
      'four-seasons-song',
      'bach-minuet-g',
      'turkish-march',
    ],
  },
  evening: {
    id: 'evening',
    label: '傍晚微风',
    tagline: '卸下一天疲惫，吹一段温暖走心的曲子',
    discColor: 'conic-gradient(from 0deg, #f97316, #ec4899, #6366f1, #f97316)',
    songIds: [
      'farewell',
      'greensleeves',
      'scarborough-fair',
      'danny-boy',
      'new-world-largo',
      'santa-lucia',
      'romance-anonimo',
    ],
  },
  night: {
    id: 'night',
    label: '深夜静谧',
    tagline: '夜深人静，轻声吹一段治愈晚安曲',
    discColor: 'conic-gradient(from 0deg, #6366f1, #a855f7, #0ea5e9, #6366f1)',
    songIds: [
      'moonlight-sonata',
      'chopin-nocturne',
      'air-on-g-string',
      'half-moon-rising',
      'brahms-lullaby',
      'silent-night',
      'caiyun-zhuiyue',
      'the-swan',
    ],
  },
};

export function getTimeSlotForHour(hour: number): TimeSlotRecommendation {
  if (hour >= 5 && hour < 12) return TIME_SLOT_RECOMMENDATIONS.morning;
  if (hour >= 12 && hour < 18) return TIME_SLOT_RECOMMENDATIONS.afternoon;
  if (hour >= 18 && hour < 22) return TIME_SLOT_RECOMMENDATIONS.evening;
  return TIME_SLOT_RECOMMENDATIONS.night;
}
