import { type ButtonHTMLAttributes, forwardRef } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-white shadow-[4px_4px_10px_rgba(27,42,107,0.35),-2px_-2px_6px_rgba(255,255,255,0.8)] hover:bg-primary-light hover:shadow-[6px_6px_14px_rgba(27,42,107,0.4)] active:shadow-[inset_2px_2px_6px_rgba(0,0,0,0.2)]',
        outline: 'neu-raised-sm text-neutral-700 hover:neu-raised active:neu-inset-sm bg-surface',
        ghost: 'hover:neu-raised-sm active:neu-inset-sm',
        danger: 'bg-danger text-white shadow-[4px_4px_10px_rgba(220,38,38,0.3)] hover:bg-danger/90',
        accent: 'bg-accent text-white shadow-[4px_4px_10px_rgba(200,30,44,0.3)] hover:bg-accent/90',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-11 px-6',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />
  ),
)
Button.displayName = 'Button'
