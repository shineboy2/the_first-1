"use client"
import { useToastStore } from "@/hooks/use-toast"
import { X, CheckCircle, AlertCircle, Info } from "lucide-react"
import { useEffect, useState } from "react"

export function Toaster() {
  const { toasts, dismiss } = useToastStore()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div 
          key={t.id} 
          className={`flex items-start gap-3 p-4 rounded-lg shadow-lg border pointer-events-auto transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 ${
            t.variant === 'destructive' ? 'bg-red-50 border-red-200 text-red-900 dark:bg-red-900/50 dark:border-red-800 dark:text-red-100' :
            t.variant === 'success' ? 'bg-green-50 border-green-200 text-green-900 dark:bg-green-900/50 dark:border-green-800 dark:text-green-100' :
            'bg-white border-gray-200 text-gray-900 dark:bg-gray-800 dark:border-gray-700 dark:text-white'
          }`}
        >
          {t.variant === 'destructive' ? <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" /> :
           t.variant === 'success' ? <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 shrink-0" /> :
           <Info className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />}
          <div className="flex-1">
            {t.title && <h3 className="font-semibold text-sm">{t.title}</h3>}
            {t.description && <p className="text-sm opacity-90 mt-1">{t.description}</p>}
          </div>
          <button onClick={() => dismiss(t.id)} className="opacity-50 hover:opacity-100 transition-opacity">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
