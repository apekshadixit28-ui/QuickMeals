'use client'

interface OptionCardProps {
  emoji:     string
  label:     string
  selected:  boolean
  onClick:   () => void
}

export default function OptionCard({ emoji, label, selected, onClick }: OptionCardProps) {
  return (
    <button
      onClick={onClick}
      className={`
        flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2
        transition-all duration-150 cursor-pointer select-none w-full
        hover:scale-105 active:scale-95
        ${selected
          ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-md'
          : 'border-gray-200 bg-white text-gray-700 hover:border-orange-300 hover:bg-orange-50/50'
        }
      `}
    >
      <span className="text-3xl">{emoji}</span>
      <span className="text-sm font-medium text-center leading-tight">{label}</span>
    </button>
  )
}
