#!/usr/bin/env python3
"""并行生成鸟类插画。多次尝试 + 模型回退（flux / turbo）。"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'public', 'bird-images')
SPECS = os.path.join(ROOT, 'tools', 'bird-image-specs.json')
SPOT_SPECS = os.path.join(ROOT, 'tools', 'spot-image-specs.json')
SPOT_OUT = os.path.join(ROOT, 'public', 'spot-images')

STYLE = (
    'wildlife nature photograph of {cn} ({en}), a {desc}, '
    'detailed feathers, natural soft daylight, blurred natural background, '
    'high detail, professional bird photography, 4k'
)


def build_prompt(spec):
    return STYLE.format(cn=spec['cn'], en=spec['en'], desc=spec['desc'])


def fetch(prompt, seed, path, tries=8):
    models = ['flux', 'turbo']
    for attempt in range(tries):
        model = models[attempt % len(models)]
        url = (
            'https://image.pollinations.ai/prompt/'
            + urllib.parse.quote(prompt)
            + f'?width=1024&height=768&nologo=true&seed={seed}&model={model}'
        )
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'birding-web/1.0'})
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = resp.read()
            if len(data) < 8000:
                raise RuntimeError(f'图片过小 {len(data)}B')
            tmp = path + '.tmp'
            with open(tmp, 'wb') as f:
                f.write(data)
            os.replace(tmp, path)
            return len(data)
        except Exception as e:  # noqa: BLE001
            if attempt == tries - 1:
                print(f'    最终失败({model}): {e}', flush=True)
            time.sleep(5 + 5 * attempt)
    return 0


def work(args):
    i, spec, out_dir = args
    name = spec['file']
    path = os.path.join(out_dir, name)
    if os.path.exists(path) and os.path.getsize(path) > 8000:
        return (name, 'skip', 0)
    size = fetch(build_prompt(spec), 1000 + i, path)
    return (name, 'ok' if size else 'fail', size)


def main():
    args = [a for a in sys.argv[1:]]
    spots = '--spots' in args
    args.remove('--spots') if spots else None
    workers = int(args[0]) if args else 4

    if spots:
        specs = json.load(open(SPOT_SPECS, encoding='utf-8'))
        out_dir = SPOT_OUT
    else:
        specs = json.load(open(SPECS, encoding='utf-8'))
        out_dir = OUT

    os.makedirs(out_dir, exist_ok=True)
    done = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = [ex.submit(work, (i, s, out_dir)) for i, s in enumerate(specs)]
        for f in as_completed(futs):
            name, status, size = f.result()
            done += 1
            print(f'[{done}/{len(specs)}] {name} {status} {size}', flush=True)
    print('全部完成', flush=True)


if __name__ == '__main__':
    main()
