import { cafeterias } from './foodie'

type Cafeteria = (typeof cafeterias)[number]
const aliases = new Map<string, Cafeteria>([
  ['凯风食堂', '凯风餐厅'],
  ['南区食堂', '南区餐厅'],
  ['南区', '南区餐厅'],
  ['听山食堂', '听山餐厅'],
  ['听山', '听山餐厅'],
  ['听荔食堂', '听荔餐厅'],
  ['听荔', '听荔餐厅'],
  ['新西南食堂', '新西南食堂(凯风餐厅)'],
  ['荔天食堂', '荔天餐厅'],
  ['荔天', '荔天餐厅'],
  ['荔山食堂', '荔山餐厅'],
  ['荔山', '荔山餐厅'],
])

function deliveryMerchant(name: string) {
  return name.match(/^(.+)\(外卖\)$/)?.[1]?.trim()
}

export function standardCafeteria(value: string) {
  const name = value.trim().normalize('NFKC')
  return (
    cafeterias.find((cafeteria) => cafeteria === name) ??
    aliases.get(name) ??
    (deliveryMerchant(name) ? '外卖' : undefined)
  )
}

function keepMerchant(window: string, merchant: string) {
  if (window === '外卖' || /未注明$/.test(window) || !window) return merchant
  if (window.includes(merchant)) return window
  return `${merchant} · ${window}`.slice(0, 60)
}

export function legacyDishLocation(cafeteria: string, window: string) {
  const merchant = deliveryMerchant(cafeteria.trim().normalize('NFKC'))
  if (merchant) return { cafeteria: '外卖', window: keepMerchant(window, merchant) }
  const standard = standardCafeteria(cafeteria)
  if (standard) return { cafeteria: standard, window }
  const hasMerchant = cafeteria && !/^(食堂未注明|示例[一二]食堂)$/.test(cafeteria)
  return { cafeteria: '其他', window: hasMerchant ? keepMerchant(window, cafeteria) : window }
}
