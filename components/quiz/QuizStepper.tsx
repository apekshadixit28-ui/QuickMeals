'use client'

import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'

interface QuizStepperProps {
  current:   number
  total:     number
  onBack:    () => void
}

export default function QuizStepper({ current, total, onBack }: QuizStepperProps) {
  const percent = Math.round((current / total) * 100)

  return (
    <div className="w-full max-w-lg mx-auto mb-10">
      <div className="flex items-center justify-between mb-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          disabled={current === 1}
          className="text-gray-400 hover:text-gray-600 disabled:opacity-0"
        >
          ← Back
        </Button>
        <span className="text-sm text-gray-400 font-medium">
          {current} of {total}
        </span>
        <div className="w-16" />
      </div>
      <Progress value={percent} className="h-2 bg-gray-100 [&>div]:bg-orange-500" />
    </div>
  )
}
