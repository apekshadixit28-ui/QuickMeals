'use client'

import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'

interface IngredientsChecklistProps {
  ingredients: string[]
}

export default function IngredientsChecklist({ ingredients }: IngredientsChecklistProps) {
  const [checked, setChecked] = useState<Set<number>>(new Set())

  function toggle(i: number) {
    setChecked(prev => {
      const next = new Set(prev)
      if (next.has(i)) { next.delete(i) } else { next.add(i) }
      return next
    })
  }

  return (
    <ul className="space-y-2">
      {ingredients.map((ing, i) => (
        <li key={i} className="flex items-start gap-3">
          <Checkbox
            id={`ing-${i}`}
            checked={checked.has(i)}
            onCheckedChange={() => toggle(i)}
            className="mt-0.5 border-orange-300 data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500"
          />
          <label
            htmlFor={`ing-${i}`}
            className={`text-sm cursor-pointer leading-snug transition-colors ${
              checked.has(i) ? 'text-gray-400 line-through' : 'text-gray-700'
            }`}
          >
            {ing}
          </label>
        </li>
      ))}
    </ul>
  )
}
