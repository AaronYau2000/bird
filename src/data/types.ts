export type ConservationStatus = 'LC' | 'NT' | 'VU' | 'EN' | 'CR'

export type BirdFamily =
  | 'Hirundinidae'
  | 'Nectariniidae'
  | '䴙䴘科 Podicipedidae'
  | '三趾鹑科 Turnicidae'
  | '企鹅科 Spheniscidae'
  | '信天翁科 Diomedeidae'
  | '卷尾科 Dicruridae'
  | '反嘴鹬科 Recurvirostridae'
  | '噪鹛科 Leiothrichidae'
  | '太阳鸟科 Nectariniidae'
  | '山雀科 Paridae'
  | '彩鹬科 Rostratulidae'
  | '戴胜科 Upupidae'
  | '杜鹃科 Cuculidae'
  | '柳莺科 Phylloscopidae'
  | '梅花雀科 Estrildidae'
  | '椋鸟科 Sturnidae'
  | '水雉科 Jacanidae'
  | '燕科 Hirundinidae'
  | '燕鸻科 Glareolidae'
  | '王鹟科 Monarchidae'
  | '秧鸡科 Rallidae'
  | '红鹳科 Phoenicopteridae'
  | '绣眼鸟科 Zosteropidae'
  | '翠鸟科 Alcedinidae'
  | '蛎鹬科 Haematopodidae'
  | '隼科 Falconidae'
  | '雀科 Passeridae'
  | '雉科 Phasianidae'
  | '雨燕科 Apodidae'
  | '鸠鸽科 Columbidae'
  | '鸥科 Laridae'
  | '鸦科 Corvidae'
  | '鸨科 Otididae'
  | '鸫科 Turdidae'
  | '鸬鹚科 Phalacrocoracidae'
  | '鸭科 Anatidae'
  | '鸮科 Strigidae'
  | '鸻科 Charadriidae'
  | '鹈鹕科 Pelecanidae'
  | '鹎科 Pycnonotidae'
  | '鹗科 Pandionidae'
  | '鹟科 Muscicapidae'
  | '鹡鸰科 Motacillidae'
  | '鹤科 Gruidae'
  | '鹪莺科 Cisticolidae'
  | '鹬科 Scolopacidae'
  | '鹭科 Ardeidae'
  | '鹮科 Threskiornithidae'
  | '鹰科 Accipitridae'
  | '鹳科 Ciconiidae'

export interface Bird {
  /** 唯一 id，使用英文名 slug */
  id: string
  /** 中文名 */
  name: string
  /** 拉丁学名 */
  scientific: string
  /** 英文名 */
  english: string
  /** 科属 */
  family: BirdFamily
  /** 保护等级（IUCN） */
  status: ConservationStatus
  /** 体长 cm */
  length: number
  /** 翼展 cm */
  wingspan?: number
  /** 体重 g */
  weight?: number
  /** 一句话摘要 */
  summary: string
  /** 详细介绍 */
  description: string
  /** 识别特征 */
  fieldMarks: string[]
  /** 生态习性 */
  habitat: string
  /** 叫声 */
  voice: string
  /** 食性 */
  diet: string
  /** 保护/观察建议 */
  tips: string
  /** 深圳 / 香港 出现情况 */
  distribution: {
    sz: SeasonLevel
    hk: SeasonLevel
  }
  /** 常见出现月份（1-12），用于观鸟点计算 */
  months: number[]
  /** 稀有/特色标记 */
  tags: string[]
  /** 插画文件路径 */
  image: string
  /** 识别用的 ImageNet 类别索引（部分鸟种有），用于 AI 识别映射 */
  imagenetIndex?: number
}

export type SeasonLevel = 'resident' | 'winter' | 'summer' | 'passage' | 'rare'

export const SEASON_LABEL: Record<SeasonLevel, string> = {
  resident: '留鸟',
  winter: '冬候鸟',
  summer: '夏候鸟',
  passage: '过境鸟',
  rare: '罕见',
}

export const SEASON_COLOR: Record<SeasonLevel, string> = {
  resident: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  winter: 'bg-sky-100 text-sky-700 border-sky-200',
  summer: 'bg-amber-100 text-amber-700 border-amber-200',
  passage: 'bg-violet-100 text-violet-700 border-violet-200',
  rare: 'bg-rose-100 text-rose-700 border-rose-200',
}

export const STATUS_LABEL: Record<ConservationStatus, string> = {
  LC: '无危 LC',
  NT: '近危 NT',
  VU: '易危 VU',
  EN: '濒危 EN',
  CR: '极危 CR',
}

export const STATUS_COLOR: Record<ConservationStatus, string> = {
  LC: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NT: 'bg-amber-50 text-amber-700 border-amber-200',
  VU: 'bg-orange-50 text-orange-700 border-orange-200',
  EN: 'bg-rose-50 text-rose-700 border-rose-200',
  CR: 'bg-red-50 text-red-800 border-red-300',
}

/** 生成 1-12 月的显示串 */
export function monthsLabel(months: number[]): string {
  if (months.length === 12) return '全年可见'
  const groups: string[] = []
  const sorted = [...months].sort((a, b) => a - b)
  let start = sorted[0]
  let prev = sorted[0]
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i]
    if (cur !== prev + 1) {
      groups.push(start === prev ? `${start}月` : `${start}-${prev}月`)
      start = cur
    }
    prev = cur
  }
  return groups.join('、')
}
