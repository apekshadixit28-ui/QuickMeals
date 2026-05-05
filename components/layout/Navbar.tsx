'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useUser } from '@/lib/hooks/useUser'

export default function Navbar() {
  const pathname = usePathname()
  const { user, loading, signOut } = useUser()

  const links = [
    { href: '/',                   label: 'Home' },
    { href: '/dashboard',          label: 'My Library' },
    { href: '/dashboard/mealplan', label: 'Meal Plan' },
  ]

  return (
    <nav className="border-b bg-white sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="font-bold text-xl text-orange-500">
          🍽️ QuickMeals
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {links.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors ${
                pathname === link.href
                  ? 'text-orange-500'
                  : 'text-gray-600 hover:text-orange-500'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {loading ? (
            <div className="w-20 h-8 bg-gray-100 rounded-md animate-pulse" />
          ) : user ? (
            <>
              <span className="text-sm text-gray-500 hidden sm:block">
                {user.user_metadata?.full_name ?? user.email}
              </span>
              <Button variant="ghost" size="sm" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth/login">Log in</Link>
              </Button>
              <Button size="sm" className="bg-orange-500 hover:bg-orange-600" asChild>
                <Link href="/auth/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
