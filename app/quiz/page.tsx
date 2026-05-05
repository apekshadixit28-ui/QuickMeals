'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import QuizStepper from '@/components/quiz/QuizStepper'
import QuizQuestion, { Option } from '@/components/quiz/QuizQuestion'
import { Button } from '@/components/ui/button'
import { QuizAnswers } from '@/types'

interface Step {
  key:       keyof QuizAnswers
  question:  string
  subtitle?: string
  options:   Option[]
  skippable?: boolean
}

const STEPS: Step[] = [
  {
    key:      'source',
    question: 'Where should we find your meals?',
    subtitle: 'Instagram uses your saved reels in your library',
    options: [
      { value: 'youtube',   label: 'YouTube',          emoji: '▶️' },
      { value: 'instagram', label: 'My Instagram Reels', emoji: '📸' },
      { value: 'both',      label: 'Both',             emoji: '🌐' },
    ],
  },
  {
    key:      'mealType',
    question: 'What meal is this for?',
    options: [
      { value: 'breakfast', label: 'Breakfast', emoji: '🌅' },
      { value: 'lunch',     label: 'Lunch',     emoji: '☀️' },
      { value: 'dinner',    label: 'Dinner',    emoji: '🌙' },
      { value: 'snack',     label: 'Snack',     emoji: '🍎' },
    ],
  },
  {
    key:      'hunger',
    question: 'How hungry are you?',
    options: [
      { value: 'light',  label: 'Light & quick', emoji: '🥗' },
      { value: 'normal', label: 'Normal',         emoji: '🍽️' },
      { value: 'heavy',  label: 'Famished',       emoji: '🍖' },
    ],
  },
  {
    key:      'time',
    question: 'How much time do you have?',
    options: [
      { value: 'under10', label: 'Under 10 min', emoji: '⚡' },
      { value: '10to30',  label: '10–30 min',    emoji: '🕐' },
      { value: '30to60',  label: '30–60 min',    emoji: '🕕' },
      { value: 'anytime', label: 'All the time', emoji: '♾️' },
    ],
  },
  {
    key:      'mood',
    question: "What's your vibe?",
    options: [
      { value: 'comfort',     label: 'Comfort food',      emoji: '🛋️' },
      { value: 'healthy',     label: 'Healthy & clean',   emoji: '🥦' },
      { value: 'adventurous', label: 'Try something new', emoji: '🌍' },
      { value: 'quickeasy',   label: 'Quick & easy',      emoji: '⚡' },
    ],
  },
  {
    key:      'cuisine',
    question: 'Any cuisine preference?',
    options: [
      { value: 'any',           label: 'Any',           emoji: '🌏' },
      { value: 'indian',        label: 'Indian',        emoji: '🇮🇳' },
      { value: 'italian',       label: 'Italian',       emoji: '🍕' },
      { value: 'mexican',       label: 'Mexican',       emoji: '🌮' },
      { value: 'asian',         label: 'Asian',         emoji: '🍜' },
      { value: 'american',      label: 'American',      emoji: '🍔' },
      { value: 'mediterranean', label: 'Mediterranean', emoji: '🫒' },
    ],
  },
  {
    key:      'dietary',
    question: 'Any dietary needs?',
    subtitle: 'Optional — tap Skip if none',
    skippable: true,
    options: [
      { value: 'none',        label: 'None',         emoji: '✅' },
      { value: 'vegetarian',  label: 'Vegetarian',   emoji: '🥬' },
      { value: 'vegan',       label: 'Vegan',        emoji: '🌱' },
      { value: 'glutenfree',  label: 'Gluten free',  emoji: '🌾' },
      { value: 'highprotein', label: 'High protein', emoji: '💪' },
    ],
  },
]

const DEFAULT_ANSWERS: QuizAnswers = {
  source:   'youtube',
  mealType: 'dinner',
  hunger:   'normal',
  time:     '10to30',
  mood:     'healthy',
  cuisine:  'any',
  dietary:  'none',
}

export default function QuizPage() {
  const router = useRouter()
  const [step, setStep]           = useState(0)
  const [answers, setAnswers]     = useState<Partial<QuizAnswers>>({})
  const [animating, setAnimating] = useState(false)

  const current  = STEPS[step]
  const selected = answers[current.key] ?? null

  function advance() {
    setAnimating(true)
    setTimeout(() => {
      if (step < STEPS.length - 1) {
        setStep(s => s + 1)
      } else {
        finish()
      }
      setAnimating(false)
    }, 150)
  }

  function handleSelect(value: string) {
    setAnswers(prev => ({ ...prev, [current.key]: value as any }))
    setTimeout(() => advance(), 300)
  }

  function handleBack() {
    if (step > 0) setStep(s => s - 1)
  }

  function handleSkip() {
    setAnswers(prev => ({ ...prev, [current.key]: 'none' as any }))
    advance()
  }

  function finish() {
    const final: QuizAnswers = { ...DEFAULT_ANSWERS, ...answers }
    sessionStorage.setItem('quizAnswers', JSON.stringify(final))
    router.push('/results')
  }

  return (
    <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-10">
      <QuizStepper current={step + 1} total={STEPS.length} onBack={handleBack} />

      <div className={`w-full transition-opacity duration-150 ${animating ? 'opacity-0' : 'opacity-100'}`}>
        <QuizQuestion
          question={current.question}
          subtitle={current.subtitle}
          options={current.options}
          selected={selected as string | null}
          onSelect={handleSelect}
        />
      </div>

      {current.skippable && (
        <Button variant="ghost" className="mt-8 text-gray-400 hover:text-gray-600" onClick={handleSkip}>
          Skip this question →
        </Button>
      )}
    </div>
  )
}
