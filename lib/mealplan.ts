export interface PlanReel {
  id:          string
  videoId:     string
  platform:    string
  title:       string
  thumbnail:   string
  url:         string
  shortsUrl:   string
  mealType:    string
  ingredients: string[]
  prepTime:    string | null
  calories:    number | null
  source:      'saved' | 'youtube'   // so UI can distinguish
}

export interface DayPlan {
  breakfast?: PlanReel
  lunch?:     PlanReel
  dinner?:    PlanReel
}

export type DayName = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'

export interface WeeklyPlan {
  weekStart: string
  days: Record<DayName, DayPlan>
}

const DAYS: DayName[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function generateWeeklyPlan(
  breakfast: PlanReel[],
  lunch:     PlanReel[],
  dinner:    PlanReel[],
): WeeklyPlan {
  // Shuffle each pool so order is random every generation
  const pools = {
    breakfast: shuffle(breakfast),
    lunch:     shuffle(lunch),
    dinner:    shuffle(dinner),
  }

  const days = {} as Record<DayName, DayPlan>

  DAYS.forEach((day, i) => {
    days[day] = {
      breakfast: pools.breakfast[i % Math.max(pools.breakfast.length, 1)],
      lunch:     pools.lunch[i % Math.max(pools.lunch.length, 1)],
      dinner:    pools.dinner[i % Math.max(pools.dinner.length, 1)],
    }
  })

  const today  = new Date()
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))

  return {
    weekStart: monday.toISOString().split('T')[0],
    days,
  }
}

export function getWeekRange(weekStart: string): string {
  const start = new Date(weekStart)
  const end   = new Date(weekStart)
  end.setDate(start.getDate() + 6)
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${fmt(start)} – ${fmt(end)}`
}
