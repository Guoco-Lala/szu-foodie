const yuan = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const timestamp = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Shanghai',
})

export function money(priceFen: number) {
  return yuan.format(priceFen / 100)
}

export function localTimestamp(value: string) {
  return timestamp.format(new Date(value))
}
