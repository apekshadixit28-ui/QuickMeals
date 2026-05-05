'use client'

import OptionCard from './OptionCard'

export interface Option {
  value:  string
  label:  string
  emoji:  string
}

interface QuizQuestionProps {
  question:  string
  subtitle?: string
  options:   Option[]
  selected:  string | null
  onSelect:  (value: string) => void
}

export default function QuizQuestion({
  question,
  subtitle,
  options,
  selected,
  onSelect,
}: QuizQuestionProps) {
  return (
    <div className="w-full max-w-lg mx-auto">
      <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 text-center mb-2">
        {question}
      </h2>
      {subtitle && (
        <p className="text-gray-400 text-center text-sm mb-8">{subtitle}</p>
      )}
      {!subtitle && <div className="mb-8" />}
      <div
        className={`grid gap-3 ${
          options.length <= 3
            ? 'grid-cols-3'
            : options.length === 4
            ? 'grid-cols-2 sm:grid-cols-4'
            : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {options.map((opt) => (
          <OptionCard
            key={opt.value}
            emoji={opt.emoji}
            label={opt.label}
            selected={selected === opt.value}
            onClick={() => onSelect(opt.value)}
          />
        ))}
      </div>
    </div>
  )
}
