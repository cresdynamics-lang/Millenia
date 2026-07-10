import type { Server as HttpServer } from 'http'
import { Server } from 'socket.io'
import { config } from './config.js'

let io: Server | null = null

export function initSocket(server: HttpServer): Server {
  io = new Server(server, { cors: { origin: config.corsOrigin } })
  io.on('connection', (socket) => {
    socket.on('subscribe', (channel: string) => socket.join(channel))
  })
  return io
}

export function emitEvent(channel: string, event: string, data: unknown) {
  io?.to(channel).emit(event, data)
}
