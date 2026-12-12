import React, { useContext, useState } from 'react'
import { assets } from '../assets/assets'
import { Link, useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'

const Navbar = () => {
    const { setShowLogin, user, credit, logout, isAdmin, theme, toggleTheme } = useContext(AppContext)
    const [menuOpen, setMenuOpen] = useState(false)
    const navigate = useNavigate()

    const signOut = () => {
        setMenuOpen(false)
        logout()
        navigate('/')
    }

    return (
        <header className='sentrox-navbar sticky top-0 z-40 -mx-4 px-4 sm:-mx-10 sm:px-10 md:-mx-14 md:px-14 lg:-mx-28 lg:px-28'>
            <nav className='flex min-h-[76px] items-center justify-between gap-3 py-3' aria-label='Main navigation'>
                <Link to='/' className='shrink-0' aria-label='SentroxAI home'>
                    <img className='w-28 sm:w-32 lg:w-40' src={assets.logo} alt='SentroxAI' />
                </Link>

                <div className='flex items-center gap-2 sm:gap-3'>
                    {user && <>
                        <Link to='/result' className='hidden rounded-full px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-blue-50 hover:text-blue-600 sm:inline-flex'>Create</Link>
                        <Link to='/result#image-history' className='hidden rounded-full px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-blue-50 hover:text-blue-600 sm:inline-flex'>My gallery</Link>
                        <Link to='/workspace' className='hidden rounded-full px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-blue-50 hover:text-blue-600 sm:inline-flex'>Workspace</Link>
                        <Link to='/buy' className='hidden rounded-full px-3 py-2 text-sm font-semibold text-gray-600 transition hover:bg-blue-50 hover:text-blue-600 sm:inline-flex'>Pricing</Link>
                    </>}

                    <button type='button' onClick={toggleTheme}
                        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                        aria-pressed={theme === 'dark'}
                        title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                        className='theme-toggle inline-flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition-all duration-200'>
                        <span aria-hidden='true'>{theme === 'dark' ? '☀️' : '🌙'}</span>
                        <span className='hidden md:inline'>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
                    </button>

                    {user ? (
                        <div className='relative'>
                            <button type='button' onClick={() => setMenuOpen(value => !value)}
                                aria-expanded={menuOpen} aria-label='Open account menu'
                                className='flex items-center gap-2 rounded-full border border-gray-200 bg-white/80 py-1.5 pl-3 pr-2 shadow-sm transition hover:border-blue-300'>
                                <span className='hidden max-w-[110px] truncate text-sm font-medium text-gray-600 md:inline'>Hi, {user.name}</span>
                                <img className='h-8 w-8 rounded-full object-cover' src={assets.profile_icon} alt='' />
                            </button>
                            {menuOpen && <>
                                <button aria-label='Close account menu' className='fixed inset-0 z-40 cursor-default' onClick={() => setMenuOpen(false)} />
                                <div className='absolute right-0 top-full z-50 mt-2 min-w-52 rounded-2xl border border-gray-100 bg-white p-2 text-sm text-gray-700 shadow-xl'>
                                    <div className='border-b border-gray-100 px-3 py-2'>
                                        <p className='font-semibold text-gray-900'>{user.name}</p>
                                        <p className='truncate text-xs text-gray-400'>{user.email}</p>
                                        <p className='mt-1 text-xs font-semibold text-blue-600'>{credit} credits available</p>
                                    </div>
                                    <Link onClick={() => setMenuOpen(false)} to='/result' className='block rounded-xl px-3 py-2.5 hover:bg-blue-50 hover:text-blue-600 sm:hidden'>Create image</Link>
                                    <Link onClick={() => setMenuOpen(false)} to='/result#image-history' className='block rounded-xl px-3 py-2.5 hover:bg-blue-50 hover:text-blue-600 sm:hidden'>My gallery</Link>
                                    <Link onClick={() => setMenuOpen(false)} to='/workspace' className='block rounded-xl px-3 py-2.5 hover:bg-blue-50 hover:text-blue-600'>My workspace</Link>
                                    <Link onClick={() => setMenuOpen(false)} to='/buy' className='block rounded-xl px-3 py-2.5 hover:bg-blue-50 hover:text-blue-600'>Buy credits / Payments</Link>
                                    {isAdmin && <Link onClick={() => setMenuOpen(false)} to='/admin' className='block rounded-xl px-3 py-2.5 hover:bg-blue-50 hover:text-blue-600'>Admin dashboard</Link>}
                                    <button onClick={signOut} className='mt-1 w-full rounded-xl px-3 py-2.5 text-left text-rose-600 hover:bg-rose-50'>Sign out</button>
                                </div>
                            </>}
                        </div>
                    ) : (
                        <div className='flex items-center gap-2 sm:gap-4'>
                            <Link to='/buy' className='hidden text-sm font-medium text-gray-600 hover:text-blue-600 sm:inline'>Pricing</Link>
                            <button onClick={() => setShowLogin(true)} className='rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 sm:px-7'>Login</button>
                        </div>
                    )}
                </div>
            </nav>
        </header>
    )
}

export default Navbar
