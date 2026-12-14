import type { ErrorRequestHandler, Request, Response } from 'express'
import { isRecord } from '../src/api/request'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function badRequest(message: string): never {
  throw new HttpError(400, 'INVALID_INPUT', message)
}

export function conflict(message: string): never {
  throw new HttpError(409, 'CONFLICT', message)
}

export function notFound(message: string): never {
  throw new HttpError(404, 'NOT_FOUND', message)
}

export function forbidden(message = '当前账号没有权限执行该操作。'): never {
  throw new HttpError(403, 'FORBIDDEN', message)
}

export function send<T>(res: Response, data: T, status = 200) {
  res.status(status).json({ data, message: '' })
}

export function bodyRecord(req: Request) {
  const body: unknown = req.body
  if (!isRecord(body)) badRequest('请提供有效的 JSON 对象。')
  return body
}

export function positiveId(value: unknown, field: string) {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  if (typeof parsed !== 'number' || !Number.isSafeInteger(parsed) || parsed < 1) {
    badRequest(`${field}必须是正整数。`)
  }
  return parsed
}

export function textField(value: unknown, label: string, max: number) {
  if (typeof value !== 'string') badRequest(`请填写${label}。`)
  const content = value.trim()
  const length = [...content].length
  if (!length || length > max) badRequest(`${label}须为 1–${max} 个字符。`)
  return content
}

export function pagination(req: Request) {
  const page = req.query.page === undefined ? 1 : positiveId(req.query.page, '页码')
  const pageSize =
    req.query.pageSize === undefined ? 20 : positiveId(req.query.pageSize, '每页条数')
  if (pageSize > 100) badRequest('每页最多 100 条记录。')
  const offset = (page - 1) * pageSize
  if (!Number.isSafeInteger(offset)) badRequest('页码超出范围。')
  return { page, pageSize, offset }
}

function inputError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    res.status(400).json({
      code: 'INVALID_INPUT',
      message: `请检查字段 ${error.issues.map((issue) => issue.path.join('.')).join('、')}。`,
    })
    return true
  }
  if (isRecord(error) && error.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ code: 'INVALID_IMAGE', message: '图片不能超过 10MB。' })
    return true
  }
  return false
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error)
  if (inputError(error, res)) return
  if (error instanceof HttpError) {
    res.status(error.status).json({ code: error.code, message: error.message })
    return
  }
  if (isRecord(error) && error.type === 'entity.parse.failed') {
    res.status(400).json({ code: 'INVALID_INPUT', message: '请求正文不是有效的 JSON。' })
    return
  }
  if (isRecord(error) && error.type === 'entity.too.large') {
    res.status(413).json({ code: 'BODY_TOO_LARGE', message: '请求正文过大。' })
    return
  }
  console.error(error instanceof Error ? error.message : '未识别的服务错误')
  res.status(500).json({ code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后重试。' })
}
