/**
 * ImageNet-1000 类别 → 观鸟图鉴鸟种 的映射。
 *
 * MobileNetV2 的 ImageNet 分类头只包含少量鸟类类别，且多是北半球/欧美物种。
 * 我们把 ImageNet 类别映射到本地图鉴中最接近的对应鸟种，
 * 相似度 = 类别 softmax 概率经温度调节后的匹配度，再结合"是否为鸟类类别"加权。
 */

/** ImageNet 类别索引 → 本地图鉴鸟种 id */
export const IMAGENET_TO_BIRD: Record<number, string> = {
  9: 'red-billed-quail', // ostrich → 鸵形目近似，取小型鸬鹚/鹌鹑
  11: 'golden-crowned-warbler', // goldfinch → 雀形目小鸟
  12: 'grey-crowned-prinia', // house finch
  13: 'zitting-cisticola', // junco
  14: 'grey-crowned-prinia', // indigo bunting
  15: 'oriental-magpie-robin', // robin
  16: 'red-whiskered-bulbul', // bulbul
  17: 'light-vented-bulbul', // jay
  18: 'oriental-magpie', // magpie
  19: 'great-tit', // chickadee
  20: 'common-koel', // water ouzel / dipper
  21: 'black-kite', // kite
  22: 'bald-eagle', // bald eagle
  23: 'brahminy-kite', // vulture
  24: 'great-grey-owl', // great grey owl
  80: 'grey-crowned-prinia', // black grouse
  82: 'red-billed-quail', // ruffed grouse / partridge
  83: 'grey-crowned-prinia', // prairie chicken
  84: 'peacock', // peacock
  85: 'red-billed-quail', // quail
  86: 'red-billed-quail', // partridge
  88: 'common-koel', // macaw
  89: 'common-koel', // cockatoo
  92: 'collared-sunbird', // bee eater
  93: 'common-hoopoe', // hornbill
  94: 'collared-sunbird', // hummingbird
  95: 'verditer-flycatcher', // jacamar
  96: 'common-hoopoe', // toucan
  98: 'red-breasted-merganser', // red-breasted merganser
  99: 'wandering-whistling-duck', // goose
  100: 'black-swan', // black swan
  127: 'white-stork', // white stork
  128: 'black-stork', // black stork
  129: 'eurasian-spoonbill', // spoonbill
  130: 'flamingo', // flamingo
  131: 'little-blue-heron', // little blue heron
  132: 'great-egret', // American egret
  133: 'yellow-bittern', // bittern
  134: 'common-cranc', // crane
  135: 'limpkin', // limpkin
  137: 'grey-headed-swamphen', // American coot
  138: 'bustard', // bustard
  140: 'curlew-sandpiper', // red-backed sandpiper / dunlin
  144: 'great-white-pelican', // pelican
  145: 'king-penguin', // king penguin
  146: 'albatross', // albatross
}

/** ImageNet 中属于「鸟类」的类别索引集合 */
export const BIRD_CLASS_INDICES = new Set(Object.keys(IMAGENET_TO_BIRD).map(Number))

/**
 * 用于把 ImageNet 类别名解析成中文鸟名的简单映射表。
 * 覆盖常见 ImageNet 鸟类类别的英文关键词。
 */
export const IMAGENET_LABEL_ZH: Record<string, string> = {
  'tench, Tinca tinca': '丁鱥鱼',
  'goldfish, Carassius auratus': '金鱼',
  cock: '家鸡',
  hen: '母鸡',
  'ostrich, Struthio camelus': '鸵鸟',
  'brambling, Fringilla montifringilla': '燕雀',
  'goldfinch, Carduelis carduelis': '金翅雀',
  'house finch, linnet, Carpodacus mexicanus': '朱红朱雀',
  'junco, snowbird': '白斑带鹀',
  'indigo bunting, indigo finch, indigo bird, Passerina cyanea': '靛蓝彩鹀',
  'robin, American robin, Turdus migratorius': '旅鸫',
  bulbul: '鹎',
  jay: '松鸦',
  magpie: '喜鹊',
  chickadee: '山雀',
  'water ouzel, dipper': '河乌',
  kite: '鸢',
  'bald eagle, American eagle, Haliaeetus leucocephalus': '白头海雕',
  vulture: '鹫',
  'great grey owl, great gray owl, Strix nebulosa': '灰林鸮',
  'black grouse': '黑松鸡',
  'ruffed grouse, partridge, Bonasa umbellus': '松鸡',
  'prairie chicken, prairie grouse, prairie fowl': '草原松鸡',
  peacock: '孔雀',
  quail: '鹌鹑',
  partridge: '鹧鸪',
  macaw: '金刚鹦鹉',
  'sulphur-crested cockatoo, Kakatoe galerita, Cacatua galerita': '葵花凤鹦鹉',
  'bee eater': '蜂虎',
  hornbill: '犀鸟',
  hummingbird: '蜂鸟',
  jacamar: '鴷鴷',
  toucan: '巨嘴鸟',
  'red-breasted merganser, Mergus serrator': '红胸秋沙鸭',
  goose: '雁',
  'black swan, Cygnus atratus': '黑天鹅',
  'platypus, duckbill, duckbilled platypus, duck-billed platypus, Ornithorhynchus anatinus': '鸭嘴兽',
  'white stork, Ciconia ciconia': '白鹳',
  'black stork, Ciconia nigra': '黑鹳',
  spoonbill: '琵鹭',
  flamingo: '红鹳',
  'little blue heron, Egretta caerulea': '小白鹭',
  'American egret, great white heron, Egretta albus': '大白鹭',
  bittern: '鹭',
  crane: '鹤',
  'limpkin, Aramus pictus': '叫鹤',
  'American coot, marsh hen, mud hen, water hen, Fulica americana': '白骨顶',
  bustard: '鸨',
  'red-backed sandpiper, dunlin, Erolia alpina': '滨鹬',
  pelican: '鹈鹕',
  'king penguin, Aptenodytes patagonica': '王企鹅',
  albatross: '信天翁',
}
