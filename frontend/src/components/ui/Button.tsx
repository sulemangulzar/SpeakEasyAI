import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        variant === 'primary' &&
          'bg-[#8B5CF6] text-[#F8FAFC] hover:bg-[#7C3AED] shadow-[0_0_24px_rgba(139,92,246,0.35)]',
        variant === 'secondary' &&
          'bg-[#151D33] text-[#F8FAFC] border border-white/10 hover:border-[#8B5CF6]/50 hover:bg-[#1B2542]',
        variant === 'ghost' && 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5',
        variant === 'danger' &&
          'bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 hover:bg-[#EF4444]/25',
        size === 'sm' && 'h-9 px-3.5 text-sm',
        size === 'md' && 'h-11 px-5 text-sm',
        size === 'lg' && 'h-12 px-7 text-base',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
