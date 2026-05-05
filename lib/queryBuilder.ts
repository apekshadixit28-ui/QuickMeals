import { QuizAnswers } from '@/types'

const HUNGER_TERMS: Record<string, string[]> = {
  light:  ['light', 'simple', 'low calorie'],
  normal: ['easy', 'homemade', 'classic'],
  heavy:  ['hearty', 'filling', 'rich'],
}

const TIME_TERMS: Record<string, string[]> = {
  under10: ['5 minute', '10 minute', 'no cook'],
  '10to30': ['15 minute', '20 minute', '30 minute'],
  '30to60': ['45 minute', 'one pot', 'weeknight'],
  anytime:  ['slow cooker', 'baked', 'roasted'],
}

const MOOD_TERMS: Record<string, string[]> = {
  comfort:     ['comfort food', 'cheesy', 'cozy'],
  healthy:     ['healthy', 'nutritious', 'clean eating'],
  adventurous: ['fusion', 'unique', 'new recipe'],
  quickeasy:   ['beginner', 'simple', 'easy'],
}

const DIETARY_TERMS: Record<string, string> = {
  vegetarian:  'vegetarian',
  vegan:       'vegan',
  glutenfree:  'gluten free',
  highprotein: 'high protein',
  none:        '',
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function buildSearchQuery(answers: QuizAnswers): string {
  const parts: string[] = []

  parts.push(pick(HUNGER_TERMS[answers.hunger]))
  parts.push(pick(TIME_TERMS[answers.time]))
  parts.push(pick(MOOD_TERMS[answers.mood]))

  if (answers.cuisine !== 'any') parts.push(answers.cuisine)

  const dietary = DIETARY_TERMS[answers.dietary]
  if (dietary) parts.push(dietary)

  parts.push(answers.mealType)
  parts.push('recipe')

  return parts.join(' ')
}
