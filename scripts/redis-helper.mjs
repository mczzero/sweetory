/**
 * 零依赖 Redis RESP 客户端与命令行工具。
 *   node scripts/redis-helper.mjs probe
 *   node scripts/redis-helper.mjs flush-namespace [prefix]
 * 默认前缀 sweetory:，环境变量 SWEET_REDIS_HOST / SWEET_REDIS_PORT / SWEET_REDIS_PASSWORD。
 */
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function encode(args) {
  const chunks = [Buffer.from(`*${args.length}\r\n`)]
  for (const arg of args) {
    const data = Buffer.from(String(arg), 'utf8')
    chunks.push(Buffer.from(`$${data.length}\r\n`), data, Buffer.from('\r\n'))
  }
  return Buffer.concat(chunks)
}

class RedisClient {
  constructor(socket) {
    this.socket = socket
    this.buffer = Buffer.alloc(0)
    this.waiters = []
    this.closed = false
    socket.on('data', (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk])
      this.drain()
    })
    socket.on('error', (error) => this.fail(error))
    socket.on('close', () => this.fail(new Error('Redis 连接已关闭')))
  }

  fail(error) {
    this.closed = true
    const pending = this.waiters.splice(0)
    for (const waiter of pending) waiter.reject(error)
  }

  drain() {
    try {
      while (this.waiters.length > 0) {
        const parsed = this.parseAt(0)
        if (!parsed) break
        this.buffer = this.buffer.subarray(parsed.offset)
        this.waiters.shift().resolve(parsed.value)
      }
    } catch (error) {
      this.fail(error)
    }
  }

  parseAt(offset) {
    if (offset >= this.buffer.length) return null
    const end = this.buffer.indexOf('\r\n', offset)
    if (end < 0) return null
    const prefix = String.fromCharCode(this.buffer[offset])
    const line = this.buffer.subarray(offset + 1, end).toString('utf8')
    if (prefix === '+') return { value: line, offset: end + 2 }
    if (prefix === '-') throw new Error(`Redis 错误：${line}`)
    if (prefix === ':') return { value: Number(line), offset: end + 2 }
    if (prefix === '$') {
      const length = Number(line)
      if (length === -1) return { value: null, offset: end + 2 }
      const start = end + 2
      const finish = start + length
      if (this.buffer.length < finish + 2) return null
      return { value: this.buffer.subarray(start, finish).toString('utf8'), offset: finish + 2 }
    }
    if (prefix === '*') {
      const count = Number(line)
      if (count === -1) return { value: null, offset: end + 2 }
      let cursor = end + 2
      const result = []
      for (let i = 0; i < count; i += 1) {
        const child = this.parseAt(cursor)
        if (!child) return null
        result.push(child.value)
        cursor = child.offset
      }
      return { value: result, offset: cursor }
    }
    throw new Error(`无法识别的 Redis 响应：${line.slice(0, 60)}`)
  }

  command(...args) {
    if (this.closed) return Promise.reject(new Error('Redis 连接已关闭'))
    return new Promise((resolve, reject) => {
      this.waiters.push({ resolve, reject })
      this.socket.write(encode(args))
    })
  }

  close() {
    try {
      this.socket.end()
      this.socket.destroy()
    } catch {
      // 忽略关闭异常
    }
  }
}

function connect(host, port, timeoutMs = 1200) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port })
    const timer = setTimeout(() => {
      socket.destroy()
      reject(new Error(`连接 Redis ${host}:${port} 超时`))
    }, timeoutMs)
    socket.once('connect', () => {
      clearTimeout(timer)
      resolve(new RedisClient(socket))
    })
    socket.once('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
  })
}

export async function openRedisClient(options = {}) {
  const host = options.host || process.env.SWEET_REDIS_HOST || '127.0.0.1'
  const port = Number(options.port || process.env.SWEET_REDIS_PORT || 6379)
  const envPassword = Object.prototype.hasOwnProperty.call(process.env, 'SWEET_REDIS_PASSWORD')
    ? process.env.SWEET_REDIS_PASSWORD
    : undefined
  const password = options.password !== undefined ? options.password : envPassword
  const client = await connect(host, port, options.timeoutMs || 1200)
  try {
    if (password !== undefined && password !== '') {
      const result = await client.command('AUTH', password)
      if (result !== 'OK') throw new Error('Redis AUTH 失败')
    }
    const database = Number(options.database ?? process.env.SWEET_REDIS_DATABASE ?? 2)
    if (database > 0) {
      const result = await client.command('SELECT', database)
      if (result !== 'OK') throw new Error('Redis SELECT 失败')
    }
    return client
  } catch (error) {
    client.close()
    throw error
  }
}

export async function probeRedis(options = {}) {
  const host = options.host || process.env.SWEET_REDIS_HOST || '127.0.0.1'
  const port = Number(options.port || process.env.SWEET_REDIS_PORT || 6379)
  const hasEnvPassword = Object.prototype.hasOwnProperty.call(process.env, 'SWEET_REDIS_PASSWORD')
  const candidates = options.passwords || (hasEnvPassword ? [process.env.SWEET_REDIS_PASSWORD || ''] : ['', '123456'])
  let lastError = ''
  for (const password of candidates) {
    let client
    try {
      client = await openRedisClient({ host, port, password, timeoutMs: 900 })
      const pong = await client.command('PING')
      if (pong !== 'PONG') throw new Error(`PING 返回 ${pong}`)
      let version = ''
      try {
        const info = await client.command('INFO', 'server')
        version = String(info).match(/redis_version:([^\r\n]+)/)?.[1] || ''
      } catch {
        // INFO 不可用不影响探测
      }
      client.close()
      return { available: true, host, port, password, version }
    } catch (error) {
      lastError = error.message
      if (client) client.close()
    }
  }
  return { available: false, host, port, error: lastError || '无法连接 Redis' }
}

export async function flushNamespace(prefix = 'sweetory:', client = null) {
  const ownsClient = !client
  let redis = client
  try {
    if (!redis) redis = await openRedisClient()
    const keys = []
    let cursor = '0'
    do {
      const [next, batch] = await redis.command('SCAN', cursor, 'MATCH', `${prefix}*`, 'COUNT', 200)
      cursor = String(next)
      if (Array.isArray(batch)) keys.push(...batch)
    } while (cursor !== '0')
    let deleted = 0
    for (let i = 0; i < keys.length; i += 100) {
      deleted += Number(await redis.command('DEL', ...keys.slice(i, i + 100))) || 0
    }
    return { available: true, matched: keys.length, deleted }
  } catch (error) {
    return { available: false, matched: 0, deleted: 0, error: error.message }
  } finally {
    if (ownsClient && redis) redis.close()
  }
}

async function main() {
  const command = process.argv[2]
  if (command === 'probe') {
    console.log(JSON.stringify(await probeRedis()))
    return
  }
  if (command === 'flush-namespace') {
    console.log(JSON.stringify(await flushNamespace(process.argv[3] || 'sweetory:')))
    return
  }
  console.error('用法：node scripts/redis-helper.mjs <probe|flush-namespace> [prefix]')
  process.exitCode = 2
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
