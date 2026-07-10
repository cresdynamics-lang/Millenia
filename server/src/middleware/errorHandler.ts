import type { Request, Response, NextFunction } from 'express'

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  console.error(err)
  if (err instanceof Error) {
    const status = (err as Error & { status?: number }).status ?? 500
    res.status(status).json({ error: err.message })
    return
  }
  res.status(500).json({ error: 'Internal server error' })
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next)
  }
}
