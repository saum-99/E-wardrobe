import { NavLink } from 'react-router-dom'

const LINKS = [
  { to: '/', label: 'Wardrobe', end: true },
  { to: '/add', label: 'Add item' },
  { to: '/outfits', label: 'Outfits' },
  { to: '/saved', label: 'Saved' },
  { to: '/buy-check', label: 'Should I buy this?' },
]

/** Top nav. On phones the links sit on their own row and scroll sideways
 *  inside the bar, so the page itself never scrolls horizontally. */
export default function Nav() {
  const linkClass = ({ isActive }) =>
    `inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-md px-2 text-sm tracking-wide transition-colors ${
      isActive ? 'font-semibold text-olive' : 'text-stone hover:text-ink'
    }`

  return (
    <header className="border-b border-ink/10 bg-linen/70 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
        <NavLink to="/" className="font-display text-xl font-bold tracking-tight text-ink">
          E-Wardrobe
        </NavLink>
        <nav className="-mx-2 flex gap-1 overflow-x-auto sm:mx-0 sm:gap-3">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
