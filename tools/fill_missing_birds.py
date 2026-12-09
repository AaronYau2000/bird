#!/usr/bin/env python3
"""补齐缺失的鸟类插画（低并发，避免限流）。"""
import json
import os
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = '/workspace/birding-web'
OUT = os.path.join(ROOT, 'public', 'bird-images')
SPECS = os.path.join(ROOT, 'tools', 'bird-image-specs.json')

STYLE = (
    'wildlife nature photograph of {cn} ({en}), a {desc}, '
    'detailed feathers, natural soft daylight, blurred natural background, '
    'high detail, professional bird photography, 4k'
)


def fetch(prompt, seed, path, tries=10):
    models = ['flux', 'turbo', 'flux']
    for attempt in range(tries):
        model = models[attempt % len(models)]
        url = (
            'https://image.pollinations.ai/prompt/'
            + urllib.parse.quote(prompt)
            + f'?width=1024&height=768&nologo=true&seed={seed}&model={model}'
        )
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'birding-web/1.0'})
            with urllib.request.urlopen(req, timeout=150) as resp:
                data = resp.read()
            if len(data) < 8000:
                raise RuntimeError(f'图片过小 {len(data)}B')
            with open(path, 'wb') as f:
                f.write(data)
            return len(data)
        except Exception as e:  # noqa: BLE001
            if attempt == tries - 1:
                print(f'    最终失败({model}): {e}', flush=True)
            time.sleep(10 + 8 * attempt)
    return 0


def work(args):
    i, spec = args
    name = spec['file']
    path = os.path.join(OUT, name)
    if os.path.exists(path) and os.path.getsize(path) > 8000:
        return name, 'skip', 0
    prompt = STYLE.format(cn=spec['cn'], en=spec['en'], desc=spec['desc'])
    size = fetch(prompt, 5000 + i, path)
    return name, 'ok' if size else 'fail', size


def main():
    specs = json.load(open(SPECS, encoding='utf-8'))
    todo = [s for s in specs if not os.path.exists(os.path.join(OUT, s['file']))]
    print('待生成', len(todo), flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=2) as ex:
        futs = [ex.submit(work, (i, s)) for i, s in enumerate(todo)]
        for f in as_completed(futs):
            name, status, size = f.result()
            done += 1
            print(f'[{done}/{len(todo)}] {name} {status} {size}', flush=True)
    print('全部完成', flush=True)


if __name__ == '__main__':
    main()
