import type { Bird } from './types'
import { BIRDS_WATER } from './birds-water'
import { BIRDS_MORE } from './birds-more'
import { BIRDS_MISC } from './birds-misc'
import { BIRDS_EXTRA_1 } from './birds-extra'
import { BIRDS_EXTRA_2 } from './birds-extra2'

/**
 * 深圳与香港地区常见 / 有代表性鸟种图鉴。
 * 地理范围：珠江口东岸（深圳）至维多利亚港一带（中国香港）。
 *
 * 数据分散在 4 个文件中维护：
 *   - birds.ts        水鸟与猛禽（基础集）
 *   - birds-water.ts  雁形目、鸻形目、鹳科、鹭科其余物种
 *   - birds-more.ts   雀形目、鸮形目、杜鹃等
 *   - birds-misc.ts   鸠鸽、小型雀形目与 ImageNet 映射参考条目
 * 此处统一合并并按 id 去重，保证图鉴中每个鸟种只出现一次。
 */
const BASE: Bird[] = [
  {
    id: 'little-egret',
    name: '白鹭',
    scientific: 'Egretta garzetta',
    english: 'Little Egret',
    family: '鹭科 Ardeidae',
    status: 'LC',
    length: 60,
    wingspan: 90,
    weight: 350,
    summary: '通体雪白、黑喙黑腿黄脚，深圳湾与香港湿地最常见的白鹭。',
    description:
      '白鹭是华南水边最容易见到的白色鹭类，体型纤细，喙与腿均为黑色，脚掌却是鲜亮的黄色——这双「黑袜黄鞋」是与大白鹭、中白鹭区分的关键。繁殖期头顶会长出两根细长的饰羽，胸前与背部披散蓑羽。它们常在滩涂、鱼塘、河口缓步觅食，也会跟随耕作的农田翻找食物。',
    fieldMarks: [
      '通体纯白，体型纤细',
      '喙黑色，腿黑色但脚掌黄色',
      '繁殖期头顶两根细长饰羽',
      '飞行时颈部收缩成 S 形，脚伸至尾后',
    ],
    habitat: '滩涂、红树林、鱼塘、河口、稻田',
    voice: '粗哑的「呱」声，受惊时连续发出',
    diet: '小鱼、虾蟹、蛙类、水生昆虫',
    tips: '清晨与退潮后的滩涂是最佳观察时机，蹲守在岸边不动，它们会主动走近。',
    distribution: { sz: 'resident', hk: 'resident' },
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    tags: ['鹭科', '留鸟', '入门推荐', '水鸟'],
    image: './bird-images/little-egret.jpg',
  },
  {
    id: 'great-egret',
    name: '大白鹭',
    scientific: 'Ardea alba',
    english: 'Great Egret',
    family: '鹭科 Ardeidae',
    status: 'LC',
    length: 90,
    wingspan: 145,
    weight: 1000,
    summary: '体态高挑的纯白大鹭，黄色长喙与黑色长腿格外醒目。',
    description:
      '大白鹭比白鹭明显高大，颈部细长呈优雅的 S 形，喙为黄色，腿与脚全黑。繁殖期背部和胸部披散细长的蓑羽，曾因此一度被大量捕杀，也间接催生了现代鸟类保护运动。它在浅水中静止伫立，突然伸颈刺击捕鱼，动作极快。',
    fieldMarks: [
      '体型大，纯白羽色',
      '喙黄色且长，繁殖期转为黑色',
      '腿与脚均为黑色',
      '飞行时颈部收缩，振翅缓慢有力',
    ],
    habitat: '大型鱼塘、河口、红树林外缘、水库浅滩',
    voice: '低沉的「呱——」声，平时安静',
    diet: '鱼类、蛙类、小型哺乳类、昆虫',
    tips: '在深圳湾公园与米埔的鱼塘边，用望远镜观察它静立捕食的全过程。',
    distribution: { sz: 'resident', hk: 'resident' },
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    tags: ['鹭科', '留鸟', '水鸟', '体形大'],
    image: './bird-images/great-egret.jpg',
  },
  {
    id: 'chinese-pond-heron',
    name: '池鹭',
    scientific: 'Ardeola bacchus',
    english: 'Chinese Pond Heron',
    family: '鹭科 Ardeidae',
    status: 'LC',
    length: 47,
    wingspan: 80,
    weight: 300,
    summary: '静止时像一块褐色石头，起飞瞬间露出雪白双翼。',
    description:
      '池鹭是华南最常见的小型鹭类之一，非繁殖期全身褐色纵纹，蹲在池塘边几乎与泥岸融为一体；一旦起飞，纯白的双翼与尾羽骤然闪现，形成强烈反差。繁殖期头颈转为栗红，背部蓝黑，十分华丽。城市公园的小池塘也常能见到它。',
    fieldMarks: [
      '非繁殖期褐色，具纵纹，似石块',
      '飞行时双翼纯白，与褐色身体对比强烈',
      '繁殖期头颈栗红、背部蓝黑',
      '体型小，颈短粗',
    ],
    habitat: '池塘、稻田、沟渠、城市公园水域',
    voice: '起飞时发出粗哑的「呱」声',
    diet: '小鱼、蛙、昆虫、虾',
    tips: '在城市公园的荷花池边最容易偶遇，注意它起飞时露出的白翅。',
    distribution: { sz: 'resident', hk: 'resident' },
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    tags: ['鹭科', '留鸟', '入门推荐', '城市公园'],
    image: './bird-images/chinese-pond-heron.jpg',
  },
  {
    id: 'black-crowned-night-heron',
    name: '夜鹭',
    scientific: 'Nycticorax nycticorax',
    english: 'Black-crowned Night Heron',
    family: '鹭科 Ardeidae',
    status: 'LC',
    length: 60,
    wingspan: 105,
    weight: 700,
    summary: '昼伏夜出的矮胖鹭类，红眼睛与黑色头顶令人印象深刻。',
    description:
      '夜鹭体态粗壮、颈部短缩，成鸟头顶与背部黑色、双翼灰色、腹部白色，眼睛呈鲜红色，繁殖期脑后垂出两三根白色细长饰羽。顾名思义，它们多在黄昏后活动，白天则成群栖在树冠上打盹，因此常在傍晚的城市河道边突然被发现。',
    fieldMarks: [
      '头顶与背部黑色，双翼灰色',
      '眼睛红色，喙粗黑',
      '体型矮胖，颈部常缩起',
      '繁殖期脑后垂白色饰羽',
    ],
    habitat: '城市河道、池塘、红树林、林间水域',
    voice: '夜间飞行时发出沙哑的「呱」声',
    diet: '鱼类、蛙类、虾蟹、昆虫',
    tips: '黄昏时分在深圳河、香港城门河等城市河道边守候，常能看到它们起飞觅食。',
    distribution: { sz: 'resident', hk: 'resident' },
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    tags: ['鹭科', '留鸟', '夜行性', '城市公园'],
    image: './bird-images/black-crowned-night-heron.jpg',
  },
  {
    id: 'black-kite',
    name: '黑鸢',
    scientific: 'Milvus migrans',
    english: 'Black Kite',
    family: '鹰科 Accipitridae',
    status: 'LC',
    length: 60,
    wingspan: 160,
    weight: 800,
    summary: '中国香港上空最醒目的猛禽，尾部浅凹如鱼尾。',
    description:
      '黑鸢是中国香港最常见的猛禽，经常成群在维多利亚港两岸、大屿山上空盘旋。它全身深褐，飞行时翼下有明显浅色斑块，最典型的特征是尾羽末端浅凹，形成略呈「鱼尾」的轮廓。它们也善于利用上升气流长时间滑翔，几乎不用扇翅。',
    fieldMarks: [
      '尾羽浅凹，形似鱼尾',
      '翼下前缘浅色斑块明显',
      '全身深褐，头颈色浅',
      '滑翔时双翼略呈浅 V 形',
    ],
    habitat: '海岸、岛屿、城市上空、山谷',
    voice: '尖细的哨音「咻——」',
    diet: '鱼类、腐肉、小型鸟兽、人类食物残渣',
    tips: '在中国香港山顶或西贡海边抬头看天，几乎一定能见到盘旋的黑鸢。',
    distribution: { sz: 'passage', hk: 'resident' },
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    tags: ['鹰科', '猛禽', '香港代表', '易观察'],
    image: './bird-images/black-kite.jpg',
  },
  {
    id: 'common-kestrel',
    name: '红隼',
    scientific: 'Falco tinnunculus',
    english: 'Common Kestrel',
    family: '隼科 Falconidae',
    status: 'LC',
    length: 34,
    wingspan: 75,
    weight: 200,
    summary: '会「悬停」的小型猛禽，冬季农田上空的常客。',
    description:
      '红隼是最容易辨认的隼类之一：雄鸟头顶灰色、背部栗红带黑斑，雌鸟全身褐色横斑。它擅长在空中定点悬停，抖动双翼扫视地面，锁定田鼠后急速俯冲。冬季的深圳农田与中国香港新界平原，经常能看到它悬停在电线杆上方。',
    fieldMarks: [
      '悬停时尾羽展开呈扇形',
      '雄鸟头顶灰色、背部栗红',
      '翼端尖，飞行时振翅快速',
      '眼下有深色「泪痕」',
    ],
    habitat: '农田、草地、湿地边缘、城市高楼',
    voice: '尖锐的「叽叽叽」连叫',
    diet: '田鼠、蜥蜴、昆虫、小鸟',
    tips: '在开阔农田边找一根高杆或电线，静候它悬停的瞬间。',
    distribution: { sz: 'winter', hk: 'winter' },
    months: [10, 11, 12, 1, 2, 3],
    tags: ['隼科', '猛禽', '冬候鸟', '悬停'],
    image: './bird-images/common-kestrel.jpg',
  },
  {
    id: 'eurasian-spoonbill',
    name: '白琵鹭',
    scientific: 'Platalea leucorodia',
    english: 'Eurasian Spoonbill',
    family: '鹮科 Threskiornithidae',
    status: 'LC',
    length: 86,
    wingspan: 130,
    weight: 2000,
    summary: '喙端扁平如汤匙的白色大型水鸟，深圳湾越冬的明星。',
    description:
      '白琵鹭通体白色，最醒目的特征是那把长而扁、末端膨大如琵琶的灰黑色喙。觅食时它将喙插入浅水左右扫动，靠触觉探测小鱼与虾蟹。每年冬季，深圳湾与米埔的鱼塘会聚集数十至上百只，与黑脸琵鹭混群，是华南最经典的水鸟景观之一。',
    fieldMarks: [
      '喙长而扁平，末端膨大如汤匙',
      '通体白色，繁殖期胸前染淡黄',
      '飞行时颈部伸直，与鹭类不同',
      '常群体扫水觅食',
    ],
    habitat: '浅水鱼塘、滩涂、河口泥滩',
    voice: '平时安静，繁殖期发出低沉的咕噜声',
    diet: '小鱼、虾蟹、水生昆虫',
    tips: '冬季在深圳湾公园与米埔的鱼塘边，可看到它们排队扫水觅食。',
    distribution: { sz: 'winter', hk: 'winter' },
    months: [11, 12, 1, 2, 3],
    tags: ['鹮科', '冬候鸟', '水鸟', '明星鸟种'],
    image: './bird-images/eurasian-spoonbill.jpg',
  },
  {
    id: 'great-cormorant',
    name: '普通鸬鹚',
    scientific: 'Phalacrocorax carbo',
    english: 'Great Cormorant',
    family: '鸬鹚科 Phalacrocoracidae',
    status: 'LC',
    length: 90,
    wingspan: 150,
    weight: 2800,
    summary: '潜水捕鱼的高手，常张开双翼晾晒羽毛。',
    description:
      '普通鸬鹚全身黑色带绿金属光泽，面部裸露皮肤黄色，繁殖期头颈会出现白色细羽。它们善于潜水追鱼，羽毛不像其他水鸟那样完全防水，因此出水后必须张开双翼在阳光下晾干——这是最容易被观察到的标志性姿态。深圳湾冬季常有大群鸬鹚在海面列队飞行。',
    fieldMarks: [
      '全身黑色，面部皮肤黄色',
      '潜水后常张开双翼晾晒',
      '飞行时排成整齐的一字或 V 字队形',
      '颈长，喙端具钩',
    ],
    habitat: '海湾、河口、水库、大型鱼塘',
    voice: '低沉的咕噜声，群体喧闹',
    diet: '鱼类为主',
    tips: '在深圳湾公园的海边栈道，傍晚能看到大群鸬鹚低空掠过水面归巢。',
    distribution: { sz: 'winter', hk: 'winter' },
    months: [10, 11, 12, 1, 2, 3, 4],
    tags: ['鸬鹚科', '冬候鸟', '水鸟', '潜水'],
    image: './bird-images/great-cormorant.jpg',
  },
  {
    id: 'saunders-gull',
    name: '黑嘴鸥',
    scientific: 'Saundersilarus saundersi',
    english: "Saunders's Gull",
    family: '鸥科 Laridae',
    status: 'VU',
    length: 33,
    wingspan: 90,
    weight: 200,
    summary: '喙短黑、体型娇小的冬候鸥，全球仅在东亚沿海越冬，深圳湾是重要停歇地。',
    description:
      '黑嘴鸥是体型最小的鸥类之一，喙短而全黑，头顶与耳后有深色冬羽斑，夏羽头部纯白。全球繁殖范围极窄，主要在天津沿海繁殖，冬季多在黄渤海与华南沿海停歇。深圳湾近年记录数量稳定且上升，是中国大陆重要的越冬与停歇地。',
    fieldMarks: [
      '喙短而全黑，是最关键特征',
      '头部具深色耳后斑（冬羽）',
      '体型小，翼短尾短、飞行轻快',
      '腿黑而短',
    ],
    habitat: '滩涂、河口、渔港、虾塘',
    voice: '尖细的「啧、啧」声',
    diet: '小鱼、虾蟹、沙虫',
    tips: '在深圳湾滩涂边缘与鱼塘围垦区寻找，常与大群普通鸻鹬混在一起。',
    distribution: { sz: 'winter', hk: 'winter' },
    months: [10, 11, 12, 1, 2, 3],
    tags: ['鸥科', '冬候鸟', '稀见', '滩涂'],
    image: './bird-images/saunders-gull.jpg',
  },
]

const ALL: Bird[] = [
  ...BASE,
  ...BIRDS_WATER,
  ...BIRDS_MORE,
  ...BIRDS_MISC,
  ...BIRDS_EXTRA_1,
  ...BIRDS_EXTRA_2,
]

const seen = new Set<string>()
export const BIRDS: Bird[] = ALL.filter((b) => {
  if (seen.has(b.id)) return false
  seen.add(b.id)
  return true
})
