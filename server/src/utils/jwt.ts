import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { config } from '../config.js'
import type { AuthUser, JwtPayload } from '../types/index.js'

export function signAccessToken(user: AuthUser): string {
  const payload: JwtPayload = {
    sub: user.id,
    role: user.role,
    departmentId: user.departmentId,
    type: 'access',
  }
  return jwt.sign(payload, config.jwt.accessSecret, { expiresIn: config.jwt.accessTtl as jwt.SignOptions['expiresIn'] })
}

export function signRefreshToken(userId: string): string {
  const payload: JwtPayload = {
    sub: userId,
    role: 'staff',
    departmentId: null,
    type: 'refresh',
  }
  return jwt.sign(payload, config.jwt.refreshSecret, { expiresIn: config.jwt.refreshTtl as jwt.SignOptions['expiresIn'] })
}

export function verifyAccessToken(token: string): JwtPayload {
  const payload = jwt.verify(token, config.jwt.accessSecret) as JwtPayload
  if (payload.type !== 'access') throw new Error('Invalid token type')
  return payload
}

export function verifyRefreshToken(token: string): JwtPayload {
  const payload = jwt.verify(token, config.jwt.refreshSecret) as JwtPayload
  if (payload.type !== 'refresh') throw new Error('Invalid token type')
  return payload
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}
