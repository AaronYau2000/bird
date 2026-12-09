import re, os, glob, json

have = {os.path.splitext(f)[0] for f in os.listdir('public/bird-images')}
specs = json.load(open('tools/bird-image-specs.json'))
known = {os.path.splitext(s['file'])[0] for s in specs}
meta = {}
for f in glob.glob('src/data/birds*.ts'):
    s = open(f).read()
    for m in re.finditer(r"id: '([a-z0-9-]+)',\n\s+name: '([^']+)',\n\s+scientific: '([^']+)',\n\s+english: '([^']+)',\n\s+family: '([^']+)'", s):
        g = m.groups()
        meta[g[0]] = {'cn': g[1], 'sc': g[2], 'en': g[3]}

DESC = {
 'black-crowned-night-heron': 'stocky night heron with black crown and back, grey wings, red eye, perched on a branch over water',
 'collared-scops-owl': 'small brown owl with ear tufts and dark collar, big dark eyes, perched in foliage',
 'common-koel': 'large cuckoo, glossy blue-black male with red eye and long tail, perched in a leafy tree',
 'common-tailorbird': 'tiny olive-green warbler with rufous crown and long upright tail, clinging to a leaf',
 'black-drongo': 'sleek glossy black bird with deeply forked long tail, perched on a wire',
 'oriental-magpie': 'black and white magpie with long blue-green glossy tail, standing on grass',
 'eurasian-teal': 'small dabbling duck, male with chestnut head and green eye patch, floating on still water',
 'wandering-whistling-duck': 'chestnut-brown whistling duck with long neck and grey bill, standing at a pond edge',
 'grey-headed-swamphen': 'large purple-blue rail with bright red bill and frontal shield, walking in marsh grass',
 'white-breasted-waterhen': 'dark slaty rail with white face and breast, long yellow-green legs, walking on mud',
 'black-winged-stilt': 'black and white wading bird with extremely long pink legs and thin black bill, in shallow water',
 'little-ringed-plover': 'small plover with golden eye ring, black and white head pattern, standing on gravel',
 'kentish-plover': 'pale sandy plover with black legs and dark breast patches, running on sandy beach',
 'oriental-pratincole': 'swallow-like shorebird with brown wings and short tail, sitting on bare ground',
 'dunlin': 'small sandpiper with black belly in breeding plumage, slightly down-curved bill, feeding on mudflat',
 'curlew-sandpiper': 'sandpiper with long down-curved bill and rufous breeding plumage, wading in shallow water',
 'sharp-tailed-sandpiper': 'medium sandpiper with rufous crown and sharp tail, standing on tidal mud',
 'long-toed-stint': 'tiny sandpiper with yellowish legs and long toes, feeding at water edge',
 'red-necked-stint': 'tiny sandpiper with rufous head and throat in breeding plumage, running on beach',
 'marsh-sandpiper': 'elegant pale sandpiper with very long thin greenish legs and needle-like bill, in shallow lagoon',
 'common-greenshank': 'large grey wader with slightly upturned pale green legs and long bill, wading',
 'wood-sandpiper': 'small dark sandpiper with pale speckles, yellowish legs, standing in muddy pool',
 'common-redshank': 'brown wader with bright red-orange legs and red bill base, calling from a post',
 'spotted-redshank': 'elegant wader with long thin red bill, black breeding plumage, wading in water',
 'black-faced-spoonbill': 'white spoonbill with black face and black spatula bill, standing in shallow water',
 'pied-oystercatcher': 'black and white oystercatcher with long orange bill and pink legs, on rocky shore',
 'baillon-bush-quail': 'tiny round quail-like bird with mottled brown plumage, hidden in tall grass',
 'grey-starling': 'glossy dark starling with red eye, perched in a fruiting tree',
 'black-naped-blue-monarch': 'small pale blue flycatcher with black nape patch and blue eye ring, on a twig',
 'grey-headed-owl': 'large brown wood owl with dark eyes and rounded head, perched on a thick branch',
 'grey-crowned-prinia': 'small brownish warbler with long tail held cocked, perched on a grass stem',
 'verditer-flycatcher-hk': 'small blue flycatcher with orange throat, perched on a low branch',
 'limpkin': 'brown streaked wading bird with long bill, standing at the edge of a marsh',
 'bustard': 'huge heavy bustard with brown barred plumage and long neck, walking in open grassland',
 'peacock': 'male Indian peafowl displaying its iridescent blue-green tail fan',
 'black-swan': 'large black swan with red bill and white wing tips, floating on a lake',
 'king-penguin': 'large penguin with black back and white belly, orange ear patches, standing upright',
 'albatross': 'large seabird with very long narrow wings gliding over the ocean',
}

add = []
for bid, info in meta.items():
    if bid in have or bid in known:
        continue
    add.append({
        'file': bid + '.jpg',
        'cn': info['cn'],
        'en': info['en'] + ' ' + info['sc'],
        'desc': DESC.get(bid, info['en']),
    })

specs += add
json.dump(specs, open('tools/bird-image-specs.json', 'w'), ensure_ascii=False, indent=2)
print('added', len(add))
for a in add:
    print(a['file'], a['cn'])
