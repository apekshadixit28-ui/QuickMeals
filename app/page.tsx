import Link from 'next/link'
import { Button } from '@/components/ui/button'

const FEATURES = [
  { emoji: '🎬', title: 'Real recipe videos',     desc: 'Get actual YouTube Shorts and Instagram reels, not just text recipes.' },
  { emoji: '⚡', title: 'Matched to your time',   desc: 'Under 10 minutes? 30 minutes? We filter by exactly how long you have.' },
  { emoji: '🥗', title: 'Auto-extracted info',    desc: 'Ingredients, prep time, and calories pulled straight from the video description.' },
  { emoji: '📅', title: 'Weekly meal planner',    desc: 'Generate a full Mon–Sun plan from your saved meals in one click.' },
  { emoji: '📸', title: 'Instagram reels too',    desc: 'Save any public Instagram food reel and get suggestions from your own collection.' },
  { emoji: '🌍', title: 'Any cuisine, any mood',  desc: 'Indian, Italian, healthy, comfort food — the quiz adapts to how you feel right now.' },
]

const HOW_IT_WORKS = [
  { step: '1', emoji: '💬', title: 'Answer 7 quick questions', desc: 'Tell us your mood, how hungry you are, how much time you have, and what cuisine you fancy.' },
  { step: '2', emoji: '🔍', title: 'We find matching reels',   desc: 'Our app searches YouTube Shorts and your saved Instagram reels to surface the best matches.' },
  { step: '3', emoji: '🍳', title: 'Cook something great',     desc: 'Watch the reel, check off ingredients, and add it to your weekly meal plan.' },
]

export default function Home() {
  return (
    <div className="flex flex-col">

      {/* ── Hero ── */}
      <section className="bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50 py-20 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <div className="text-6xl mb-6">🍽️</div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-5 leading-tight">
            What do you feel like<br className="hidden sm:block" /> eating today?
          </h1>
          <p className="text-lg text-gray-500 max-w-xl mx-auto mb-8">
            Answer 7 quick questions — we&apos;ll find the perfect recipe reels from YouTube
            and Instagram matched to your mood, time, and taste.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              size="lg"
              className="bg-orange-500 hover:bg-orange-600 text-white text-lg px-10 py-6 rounded-full shadow-md"
              asChild
            >
              <Link href="/quiz">Find My Meals →</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="text-lg px-10 py-6 rounded-full"
              asChild
            >
              <Link href="/auth/signup">Create free account</Link>
            </Button>
          </div>
          <p className="text-sm text-gray-400 mt-4">No sign up needed · Free forever</p>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 text-center mb-12">
            How it works
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {HOW_IT_WORKS.map(item => (
              <div key={item.step} className="flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-lg mb-4">
                  {item.step}
                </div>
                <div className="text-3xl mb-3">{item.emoji}</div>
                <h3 className="font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 text-center mb-12">
            Everything you need to decide what to cook
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(f => (
              <div key={f.title} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                <div className="text-3xl mb-3">{f.emoji}</div>
                <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Meal plan CTA ── */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-2xl mx-auto text-center">
          <div className="text-5xl mb-5">📅</div>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
            Plan your whole week in one click
          </h2>
          <p className="text-gray-500 mb-8">
            Save meals you love, then generate a full Mon–Sun breakfast, lunch and dinner plan.
            Swap any slot you don&apos;t feel like and watch the reel right from the plan.
          </p>
          <Button
            size="lg"
            className="bg-orange-500 hover:bg-orange-600 text-white px-10 py-6 rounded-full text-lg"
            asChild
          >
            <Link href="/auth/signup">Get started free →</Link>
          </Button>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t py-8 px-4 bg-gray-50">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-400">
          <span>🍽️ <strong className="text-gray-600">QuickMeals</strong> — find what to cook today</span>
          <div className="flex gap-5">
            <Link href="/quiz"      className="hover:text-orange-500 transition-colors">Take the quiz</Link>
            <Link href="/dashboard" className="hover:text-orange-500 transition-colors">My Library</Link>
            <Link href="/auth/signup" className="hover:text-orange-500 transition-colors">Sign up</Link>
          </div>
          <span>Powered by YouTube Data API</span>
        </div>
      </footer>

    </div>
  )
}
