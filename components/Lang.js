'use client'
import { createContext, useContext } from 'react'
import { mk } from '@/lib/tr'
const Ctx = createContext('th')
export const LangProvider = ({ lang, children }) => <Ctx.Provider value={lang}>{children}</Ctx.Provider>
export const useLang = () => useContext(Ctx)
export const useT = () => mk(useContext(Ctx))
