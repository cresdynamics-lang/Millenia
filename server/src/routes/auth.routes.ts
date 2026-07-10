import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, withTransaction } from '../db/pool.js'
import { signAccessToken, signRefreshToken, verifyRefreshToken, hashToken } from '../utils/jwt.js'
import { authenticate } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import type { AuthUser } from '../types/index.js'

const router = Router()

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string }
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password required' })
    return
  }
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.password_hash, u.department_id, u.bd_access, u.hr_access, d.business_unit_id
     FROM users u LEFT JOIN departments d ON d.id = u.department_id
     WHERE u.email = $1 AND u.is_active = TRUE AND u.deleted_at IS NULL`,
    [email.toLowerCase()],
  )
  const user = rows[0]
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }
  const authUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    departmentId: user.department_id,
    businessUnitId: user.business_unit_id,
    bdAccess: user.bd_access === true,
    hrAccess: user.hr_access === true,
  }
  const accessToken = signAccessToken(authUser)
  const refreshToken = signRefreshToken(user.id)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [user.id, hashToken(refreshToken), expiresAt],
  )
  res.json({
    accessToken,
    refreshToken,
    user: {
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
      role: authUser.role,
      departmentId: authUser.departmentId,
      businessUnitId: authUser.businessUnitId,
      bdAccess: authUser.bdAccess,
      hrAccess: authUser.hrAccess,
    },
  })
}))

router.post('/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string }
  if (!refreshToken) {
    res.status(400).json({ error: 'Refresh token required' })
    return
  }
  const payload = verifyRefreshToken(refreshToken)
  const tokenHash = hashToken(refreshToken)
  const { rows } = await query(
    `SELECT rt.id, u.id, u.name, u.email, u.role, u.department_id, u.bd_access, u.hr_access, d.business_unit_id
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     WHERE rt.token_hash = $1 AND rt.revoked_at IS NULL AND rt.expires_at > NOW()
       AND u.is_active = TRUE AND u.deleted_at IS NULL`,
    [tokenHash],
  )
  if (!rows[0]) {
    res.status(401).json({ error: 'Invalid refresh token' })
    return
  }
  await query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`, [rows[0].id])
  const authUser: AuthUser = {
    id: rows[0].id,
    name: rows[0].name,
    email: rows[0].email,
    role: rows[0].role,
    departmentId: rows[0].department_id,
    businessUnitId: rows[0].business_unit_id,
    bdAccess: rows[0].bd_access === true,
    hrAccess: rows[0].hr_access === true,
  }
  const newAccess = signAccessToken(authUser)
  const newRefresh = signRefreshToken(rows[0].id)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [rows[0].id, hashToken(newRefresh), expiresAt],
  )
  res.json({ accessToken: newAccess, refreshToken: newRefresh })
}))

router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  await query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`, [req.user!.id])
  res.json({ ok: true })
}))

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  res.json({ user: req.user })
}))

export default router
