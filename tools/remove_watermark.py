#!/usr/bin/env python3
"""去除图片右下角 pollinations.ai 水印。

做法：把右下角矩形区域用其左侧相邻区域的内容镜像覆盖。
自然背景（草地、水面、树影）镜像后视觉上几乎无痕，且不会留下模糊痕迹。
"""
import glob
import os
import sys

from PIL import Image

# 水印在 886x665 画布上的大致范围（含边距）
BOX = (640, 590, 886, 665)


def remove_watermark(path: str, box=BOX) -> bool:
    try:
        im = Image.open(path).convert('RGB')
    except Exception as e:  # noqa: BLE001
        print(f'  跳过(打不开) {os.path.basename(path)}: {e}')
        return False

    w, h = im.size
    x0, y0, x1, y1 = box
    if x1 > w or y1 > h:
        return False

    # 取水印区域左侧同宽同高的条带，镜像覆盖
    sw = x1 - x0
    src_x0 = x0 - sw
    if src_x0 < 0:
        return False
    src = im.crop((src_x0, y0, src_x0 + sw, y1)).transpose(Image.FLIP_LEFT_RIGHT)
    im.paste(src, (x0, y0))
    im.save(path, 'JPEG', quality=88, optimize=True)
    return True


def main():
    roots = sys.argv[1:] or [
        'public/bird-images',
        'public/spot-images',
    ]
    total = 0
    ok = 0
    for root in roots:
        for f in sorted(glob.glob(os.path.join(root, '*.jpg'))):
            total += 1
            if remove_watermark(f):
                ok += 1
    print(f'处理 {ok}/{total} 张')


if __name__ == '__main__':
    main()
