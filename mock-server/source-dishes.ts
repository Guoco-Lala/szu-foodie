import { dishSummary, rowText, transaction, type Database } from './database'
import type { RankingItem, Star } from '../src/types/foodie'

const sourcePrefix = '资料来源：微信公众号「深大考试君」《深大美食红黑榜》'
const notes = [
  [
    '烧鸭饭',
    '第 1 期',
    '原文只写了南区食堂，没细到楼层或窗口。文中记录 10 元，找窗口时可以先问烧鸭饭。',
  ],
  [
    '炒刀削牛肉面',
    '第 1 期',
    '原文把窗口写成「新疆人炒刀削牛肉面」，位置在凯风餐厅四楼，当时记录 16 元。',
  ],
  [
    '牛肉炒刀削面',
    '第 1 期',
    '同一期还有一条名字相近的刀削面投稿。这条同样来自凯风餐厅四楼，原文没有写清是否为同一窗口。',
  ],
  [
    '鸡肉石锅拌饭',
    '第 1 期',
    '原文记录新西南食堂一楼、15 元。投稿者提到多等一会儿，锅边会有锅巴。',
  ],
  [
    '捞面',
    '第 1 期',
    '原文记录 13 元，没写具体食堂。投稿者觉得加面前后的分量差别明显，可以按饭量选择。',
  ],
  ['土豆牛肉', '第 1 期', '这道是原文写的听荔点炒，括号标注南区东北门，当时记录 18 元。'],
  ['孜然牛肉拌饭', '第 1 期', '这份来自「小浩同学」，原文常价写 19 元，还提到偶尔会有 15 元特价。'],
  ['叉烧饭', '第 1 期', '原文位置是听山餐厅二楼烧腊档，当时记录 19 元，搭配写的是水煮包菜。'],
  [
    '麻辣烫',
    '第 1 期',
    '原文记录南区食堂、16 元，未注明窗口。想调味的话，投稿者提到可以自行加酱油和剁椒。',
  ],
  ['酸汤臊子面', '第 18 期', '原文写的是听山餐厅三楼，当时记录 15 元，窗口名称未单独注明。'],
  [
    '咖喱蛋包饭',
    '第 18 期',
    '两条投稿都指向南区餐厅三楼的 22 元蛋包饭，其中一条也称「咖喱猪排蛋包饭」。',
  ],
  [
    '猪杂粥',
    '第 18 期',
    '原文记录荔天餐厅三楼特色粥窗口、12 元。投稿者当时还提到可以问窗口多加一点青菜。',
  ],
  [
    '炒螺蛳粉',
    '第 18 期',
    '这条记录的是「老螺纪」外卖，当时为 17 元。原文的口味评价出自一次投稿。',
  ],
  [
    '水煮肉片',
    '第 18 期',
    '原文记录听山餐厅「水煮屋」、18 元，没写楼层。投稿提到份量和蔬菜都比较足。',
  ],
] as const

// Each row contains five independent example scores for the public chart.
const demoScores = new Map<string, readonly Star[]>([
  ['烧鸭饭', [5, 4, 4, 4, 5]],
  ['炒刀削牛肉面', [5, 4, 5, 4, 4]],
  ['鸡肉石锅拌饭', [5, 5, 4, 5, 4]],
  ['咖喱蛋包饭', [5, 4, 5, 5, 5]],
  ['水煮肉片', [4, 5, 4, 4, 4]],
])

export function syncSourceComments(db: Database, timestamp: string) {
  return transaction(db, () => {
    const add = db.prepare(`
      INSERT INTO comments (dish_id, user_id, content, created_at)
      SELECT d.id, reviewer.id, ?, ? FROM dishes d
      JOIN users owner ON owner.id = d.owner_id AND owner.nickname IN ('学生甲', '学生乙')
      JOIN users reviewer ON reviewer.role = 'STUDENT'
        AND reviewer.nickname = CASE owner.nickname WHEN '学生甲' THEN '学生乙' ELSE '学生甲' END
      WHERE d.status = 'APPROVED' AND d.name = ? AND d.description LIKE ?
        AND NOT EXISTS (
          SELECT 1 FROM comments c WHERE c.dish_id = d.id AND c.user_id = reviewer.id AND c.content = ?
        )
    `)
    let added = 0
    for (const [name, issue, text] of notes) {
      const content = `资料补注（深大考试君《深大美食红黑榜》${issue}）：${text}`
      added += Number(add.run(content, timestamp, name, `${sourcePrefix}%`, content).changes)
    }
    return added
  })
}

export function demoRankings(db: Database, cafeteria?: string): RankingItem[] {
  const approved = db
    .prepare(
      `
    SELECT * FROM dishes WHERE status = 'APPROVED' AND description LIKE ?
      AND (? IS NULL OR cafeteria = ?) ORDER BY id
  `,
    )
    .all(`${sourcePrefix}%`, cafeteria ?? null, cafeteria ?? null)
  const results: RankingItem[] = []
  for (const row of approved) {
    const scores = demoScores.get(rowText(row.name))
    if (!scores) continue
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    for (const score of scores) distribution[score] += 1
    results.push({
      ...dishSummary(db, row),
      count: scores.length,
      average: scores.reduce<number>((sum, score) => sum + score, 0) / scores.length,
      distribution,
    })
  }
  return results.sort((a, b) => b.average - a.average || a.id - b.id).slice(0, 10)
}
