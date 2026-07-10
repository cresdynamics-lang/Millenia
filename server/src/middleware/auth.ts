import type { Request, Response, NextFunction } from 'express'
import { query } from '../db/pool.js'
import { verifyAccessToken } from '../utils/jwt.js'
import type { AuthUser, UserRole } from '../types/index.js'

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  try {
    const payload = verifyAccessToken(header.slice(7))
    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.role, u.department_id, u.bd_access, u.hr_access, d.business_unit_id
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = $1 AND u.is_active = TRUE AND u.deleted_at IS NULL`,
      [payload.sub],
    )
    if (!rows[0]) {
      res.status(401).json({ error: 'User not found or inactive' })
      return
    }
    req.user = {
      id: rows[0].id,
      name: rows[0].name,
      email: rows[0].email,
      role: rows[0].role as UserRole,
      departmentId: rows[0].department_id,
      businessUnitId: rows[0].business_unit_id,
      bdAccess: rows[0].bd_access === true,
      hrAccess: rows[0].hr_access === true,
    }
    req.ipAddress = req.ip
    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }
    if (req.user.role === 'admin' || roles.includes(req.user.role)) {
      next()
      return
    }
    res.status(403).json({ error: 'Insufficient permissions' })
  }
}

export function requireHrAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  if (req.user.role === 'admin' || req.user.role === 'director' || req.user.hrAccess) {
    next()
    return
  }
  res.status(403).json({ error: 'HR access required' })
}

export function requireBdAccess(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  if (req.user.role === 'admin' || req.user.role === 'director' || req.user.bdAccess) {
    next()
    return
  }
  res.status(403).json({ error: 'BD Pipeline access required' })
}

export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    next()
    return
  }
  authenticate(req, res, next)
}
