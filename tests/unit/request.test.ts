import { expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createApiClient } from '../../src/api/request'

it('解析公共响应、发送 JSON 与同源会话', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ data: 101, message: '' }))
  const request = createApiClient({ fetcher })
  await expect(request('/dishes', z.number(), { method: 'POST', body: { id: 101 } })).resolves.toBe(
    101,
  )
  expect(fetcher).toHaveBeenCalledWith(
    '/api/v1/dishes',
    expect.objectContaining({
      credentials: 'same-origin',
      method: 'POST',
      body: '{"id":101}',
    }),
  )
})

it('保留错误码，按调用方意图处理会话过期', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () =>
      Response.json({ code: 'UNAUTHORIZED', message: '请先登录' }, { status: 401 }),
    )
  const onUnauthorized = vi.fn()
  const request = createApiClient({ fetcher, onUnauthorized })
  await expect(request('/me', z.object({}), { handleUnauthorized: false })).rejects.toMatchObject({
    status: 401,
    code: 'UNAUTHORIZED',
  })
  expect(onUnauthorized).not.toHaveBeenCalled()
  await expect(request('/me', z.object({}))).rejects.toThrow('请先登录')
  expect(onUnauthorized).toHaveBeenCalledTimes(1)
})

it('拒绝错误响应结构，保留网络错误与取消语义', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ data: { id: 'x' }, message: '' }))
    .mockRejectedValue(new TypeError('network down'))
  const request = createApiClient({ fetcher })
  await expect(request('/me', z.object({ id: z.number() }))).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  })
  await expect(request('/me', z.object({}))).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  const controller = new AbortController()
  controller.abort()
  await expect(request('/me', z.object({}), { signal: controller.signal })).rejects.toMatchObject({
    name: 'AbortError',
  })
})
