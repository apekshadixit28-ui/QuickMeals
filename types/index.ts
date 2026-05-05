export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Platform = 'youtube' | 'instagram';

export type ReelSource = 'youtube' | 'instagram' | 'both';

export interface QuizAnswers {
  source: ReelSource;
  mealType: MealType;
  hunger: 'light' | 'normal' | 'heavy';
  time: 'under10' | '10to30' | '30to60' | 'anytime';
  mood: 'comfort' | 'healthy' | 'adventurous' | 'quickeasy';
  cuisine: 'any' | 'indian' | 'italian' | 'mexican' | 'asian' | 'american' | 'mediterranean';
  dietary: 'none' | 'vegetarian' | 'vegan' | 'glutenfree' | 'highprotein';
}

export interface ExtractedMealInfo {
  ingredients: string[];
  prepTime: string | null;
  calories: number | null;
  servings: number | null;
  method: 'groq' | 'regex';
}

export interface Reel {
  videoId: string;
  platform: Platform;
  title: string;
  thumbnail: string;
  channelName: string;
  url: string;
  duration: string;
  extracted?: ExtractedMealInfo;
  mealType?: MealType;
  savedAt?: string;
}

export interface SavedReel extends Reel {
  id: string;
  cuisine?: string;
  savedAt: string;
}

export interface DayPlan {
  breakfast?: SavedReel;
  lunch?: SavedReel;
  dinner?: SavedReel;
}

export interface WeeklyPlan {
  weekStart: string;
  days: Record<
    'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday',
    DayPlan
  >;
}
