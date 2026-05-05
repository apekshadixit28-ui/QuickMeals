'use client'

import PlanSlot from './PlanSlot'
import { WeeklyPlan, DayName, PlanReel } from '@/lib/mealplan'

interface WeeklyGridProps {
  plan:    WeeklyPlan
  onSwap:  (day: DayName, mealType: 'breakfast' | 'lunch' | 'dinner') => void
  onClick: (reel: PlanReel) => void
}

const DAYS: { key: DayName; label: string }[] = [
  { key: 'monday',    label: 'Mon' },
  { key: 'tuesday',   label: 'Tue' },
  { key: 'wednesday', label: 'Wed' },
  { key: 'thursday',  label: 'Thu' },
  { key: 'friday',    label: 'Fri' },
  { key: 'saturday',  label: 'Sat' },
  { key: 'sunday',    label: 'Sun' },
]

const MEALS: { key: 'breakfast' | 'lunch' | 'dinner'; label: string; emoji: string }[] = [
  { key: 'breakfast', label: 'Breakfast', emoji: '🌅' },
  { key: 'lunch',     label: 'Lunch',     emoji: '☀️' },
  { key: 'dinner',    label: 'Dinner',    emoji: '🌙' },
]

export default function WeeklyGrid({ plan, onSwap, onClick }: WeeklyGridProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse min-w-[700px]">
        <thead>
          <tr>
            <th className="w-24 py-2 text-left text-xs text-gray-400 font-medium pr-3" />
            {DAYS.map(d => (
              <th key={d.key} className="py-2 text-center text-xs font-semibold text-gray-600 px-1">
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MEALS.map(meal => (
            <tr key={meal.key}>
              <td className="py-2 pr-3 text-xs font-medium text-gray-500 whitespace-nowrap align-top pt-3">
                {meal.emoji} {meal.label}
              </td>
              {DAYS.map(day => (
                <td key={day.key} className="py-1 px-1 align-top">
                  <PlanSlot
                    reel={plan.days[day.key][meal.key]}
                    onSwap={() => onSwap(day.key, meal.key)}
                    onClick={onClick}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
