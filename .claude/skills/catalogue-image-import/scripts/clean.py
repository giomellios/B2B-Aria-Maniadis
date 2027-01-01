"""Clean a crop cut from a catalogue page: keep only the product, drop code badges, prices, colour words,
divider lines and fragments of neighbouring products.

Steps: (0) OCR: text on white page background is painted white; code/price text on top of a photo (badge
printed over the picture) is inpainted; other text on a product (its own print, e.g. SANTORINI) is kept.
(1) flat-coloured code badges are removed, (2) thin divider lines are removed, (3) connected components:
every product piece is kept, short text lines / specks / small pieces cut off at the crop edge are dropped,
holes inside kept pieces are kept as they are (white/pale products), (4) tight crop + margin.
Usage: python clean.py <in_dir> <out_dir>  -> cleaned PNGs + report.json (what each step removed)"""
import difflib, json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image
import cv2

_OCR = None
# catalogue label words (OCR reads Greek capitals partly as Latin look-alikes, so both spellings are listed)
LABEL_WORDS = re.compile('|'.join([
    'ΜΑΥΡΟ', 'MAYPO', 'ΜΠΕΖ', 'MΠEZ', 'ΜΠΛΕ', 'MΠΛE', 'ΛΕΥΚΟ', 'ΛEYKO', 'ΚΑΦΕ', 'KAΦE', 'ΓΚΡΙ', 'ΓKPI',
    'ΡΟΖ', 'POZ', 'ΚΟΚΚΙΝΟ', 'KOKKINO', 'ΠΡΑΣΙΝΟ', 'ΠPAΣINO', 'ΧΡΥΣΟ', 'XPYΣO', 'XPYEO', 'ΑΣΗΜΙ', 'AΣHMI',
    'ΓΑΛΑΖΙΟ', 'ΓAΛAZIO', 'TAAAZIO', 'ΡΟΥΑ', 'POYA', 'ΠΑΓΟΥ', 'ΠAΓOY', 'ΦΥΣΙΚΟ', 'ΦYΣIKO', 'ΦYZI', 'ΑΧΥΡΙ',
    'AXYPI', 'ΣΠΑΓΓΙ', 'ΧΑΚΙ', 'XAKI', 'ΚΥΑΝΟ', 'KYANO', 'ΠΟΡΤΟ', 'ΜΩΒ', 'ΛΙΛΑ', 'ΤΙΡΚΟΥΑΖ', 'ΦΟΥΞΙΑ',
    'ΚΙΤΡΙΝΟ', 'ΠΟΡΤΟΚΑΛΙ', 'ΣΙΕΛ', 'ΕΥΚΑΙΡΙ', 'EYKAIPI', 'ΣΥΣΚ', 'ΣΕΤ', 'TEM.', 'ΤΕΜ.']))
# OCR reads Greek capitals as Latin look-alikes and confuses similar shapes (Σ/E/Z/5, Φ/D/Q/O, Π/N/I, Γ/T, Λ/A):
# both sides are folded to one letter per shape group before comparing
_GROUPS = {'S': 'ΣEΕZΖ5', 'O': 'ΦDQOΟ0Θ', 'A': 'ΛAΑΔ', 'I': 'ΠNIΙ1L', 'T': 'ΓTΤ', 'Y': 'ΥY', 'K': 'ΚK', 'P': 'ΡP',
           'X': 'ΧX', 'M': 'ΜM', 'B': 'ΒB', 'H': 'ΗH', 'W': 'ΩW'}
LOOK = str.maketrans({c: k for k, cs in _GROUPS.items() for c in cs})
LABEL_LATIN = {w.translate(LOOK) for w in LABEL_WORDS.pattern.split('|') if len(w) >= 3}
CODE_OR_PRICE = re.compile(r'€|\d+[,.]\d\d|^[A-Z]{0,2}\s?\d{3,5}|\d{2}-\d{2,3}|^NO\s?\d')


def strip_text(rgb):
    """OCR pass (step 0). Returns the image with label text removed + what was removed."""
    global _OCR
    if _OCR is None:
        from rapidocr_onnxruntime import RapidOCR
        _OCR = RapidOCR()
    h, w = rgb.shape[:2]
    f = min(1.0, 1600 / max(h, w))            # OCR on a copy of at most 1600 px (memory), boxes scaled back
    small = rgb if f == 1 else cv2.resize(rgb, (round(w * f), round(h * f)), interpolation=cv2.INTER_AREA)
    res, _ = _OCR(small[:, :, ::-1].copy())
    res = [([[p[0] / f, p[1] / f] for p in box], txt, conf) for box, txt, conf in res or []]
    out, removed, mask = rgb.copy(), [], np.zeros((h, w), np.uint8)
    for box, txt, conf in res or []:
        if conf < 0.5:
            continue
        xs, ys = [int(p[0]) for p in box], [int(p[1]) for p in box]
        x0, y0, x1, y1 = max(min(xs), 0), max(min(ys), 0), min(max(xs), w), min(max(ys), h)
        th = max(y1 - y0, 4)
        e = int(th * 0.6)
        rx0, ry0, rx1, ry1 = max(x0 - e, 0), max(y0 - e, 0), min(x1 + e, w), min(y1 + e, h)
        ring = np.concatenate([rgb[ry0:ry0 + 3, rx0:rx1].reshape(-1, 3), rgb[ry1 - 3:ry1, rx0:rx1].reshape(-1, 3),
                               rgb[ry0:ry1, rx0:rx0 + 3].reshape(-1, 3), rgb[ry0:ry1, rx1 - 3:rx1].reshape(-1, 3)])
        white = (ring.min(1) > 225).mean() if len(ring) else 1
        # wider ring: a catalogue label stands in empty page space; print on a white bag has other print /
        # stripes / the bag's edge around it
        E = int(th * 2.5)
        ox0, oy0, ox1, oy1 = max(x0 - E, 0), max(y0 - E, 0), min(x1 + E, w), min(y1 + E, h)
        outer = rgb[oy0:oy1, ox0:ox1].min(2)
        inner = np.zeros(outer.shape, bool); inner[ry0 - oy0:ry1 - oy0, rx0 - ox0:rx1 - ox0] = True
        space = (outer[~inner] >= 245).mean() if (~inner).any() else 1
        t = txt.upper().replace(' ', '')
        lt = re.sub(r'[^A-Z]', '', t.translate(LOOK))
        exact = lt in LABEL_LATIN
        best = max((difflib.SequenceMatcher(None, lt, wd).ratio() for wd in LABEL_LATIN), default=0)
        sub = len(lt) >= 2 and any(lt in wd for wd in LABEL_LATIN)
        label = 2 <= len(lt) <= 10 and t == t.upper() and (best >= 0.75 or ((sub or best >= 0.65) and white > 0.6))
        code = (CODE_OR_PRICE.search(t) or LABEL_WORDS.search(t) or exact or label) and '%' not in t
        if white > 0.6 and (code or (space > 0.9 and th < 75)):   # code / price / label on the page background
            out[ry0:ry1, rx0:rx1] = 255
            removed.append(txt)
        elif code and white <= 0.6:                       # code badge printed over the photo
            # the badge = flat area around the text with the colour of the text box's border
            win = rgb[max(y0 - 2 * th, 0):min(y1 + 2 * th, h), max(x0 - 2 * th, 0):min(x1 + 2 * th, w)]
            ref = np.median(np.concatenate([rgb[y0:y1, max(x0 - 4, 0):x0 + 1].reshape(-1, 3),
                                            rgb[y0:y1, x1 - 1:min(x1 + 4, w)].reshape(-1, 3)]), 0)
            near = (np.abs(win.astype(np.int16) - ref).sum(2) < 40).astype(np.uint8)
            if ref.min() > 225:                           # white surround: no badge to follow, just the text
                near[:] = 0
            n, lab, st, _ = cv2.connectedComponentsWithStats(near)
            m = np.zeros_like(near)
            for i in range(1, n):
                bx, by, bw2, bh2, ar = st[i]
                if ar > 0.2 * (x1 - x0) * th and bw2 * bh2 < 6 * (x1 - x0 + 2 * e) * (th + 2 * e):
                    m[lab == i] = 1
            oy, ox = max(y0 - 2 * th, 0), max(x0 - 2 * th, 0)
            mask[oy:oy + m.shape[0], ox:ox + m.shape[1]] |= m
            mask[ry0:ry1, rx0:rx1] = 1
            removed.append('~' + txt)
    if mask.any():
        mask = cv2.dilate(mask, np.ones((5, 5), np.uint8), iterations=2)
        out = cv2.inpaint(out, mask * 255, 7, cv2.INPAINT_TELEA)
    return out, removed


def clean(im, use_ocr=True):
    a = np.asarray(im.convert('RGB'))
    texts = []
    if use_ocr:
        a, texts = strip_text(a)
    a = a.astype(np.int16)
    mx, mn = a.max(2), a.min(2)
    fg = (mn < 235) | ((mx - mn) > 25)                      # not page-white
    k = np.ones((3, 3), np.uint8)
    h, w = fg.shape
    # 1. code badges: small flat-coloured rounded rectangles (pink/teal/blue/orange) with the code printed in them
    flat = (cv2.blur(a.astype(np.float32), (9, 9)) - a).__abs__().sum(2) < 18
    cand = (flat & fg & ((mx - mn) > 20)).astype(np.uint8)
    cand = cv2.morphologyEx(cand, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    nb, lb, st, _ = cv2.connectedComponentsWithStats(cand)
    badges = 0
    for i in range(1, nb):
        x, y, bw, bh, area = st[i]
        if 35 <= bh <= 110 and 80 <= bw <= 330 and 1.6 <= bw / bh <= 7 and area > 0.6 * bw * bh:
            fg[max(y - 6, 0):y + bh + 6, max(x - 6, 0):x + bw + 6] = False
            badges += 1
    # 1b. uniform bands along the crop border (divider lines cut into the crop)
    for axis in (0, 1):
        n_ = w if axis == 0 else h
        for idx in list(range(min(25, n_))) + list(range(max(n_ - 25, 0), n_)):
            line_px = a[:, idx] if axis == 0 else a[idx, :]
            on = fg[:, idx] if axis == 0 else fg[idx, :]
            if on.mean() > 0.85 and line_px[on].std(0).max() < 12:
                if axis == 0: fg[:, idx] = False
                else: fg[idx, :] = False
    # 2. thin page divider lines (long and 1-8 px thick)
    u8 = fg.astype(np.uint8)
    lines = cv2.morphologyEx(u8, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (max(w // 4, 40), 1))) |             cv2.morphologyEx(u8, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(h // 4, 40))))
    thick = cv2.morphologyEx(u8, cv2.MORPH_OPEN, np.ones((10, 10), np.uint8))
    fg &= ~((lines > 0) & (cv2.dilate(thick, k, iterations=2) == 0))
    fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, k).astype(bool)
    # 3. components: keep every product piece; drop text (short glyph lines), specks, and cut-off neighbours
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(fg.astype(np.uint8), k, iterations=3))
    if n <= 1:
        return im, {'components': 0}
    areas = st[1:, cv2.CC_STAT_AREA]; big = areas.max()
    keep = np.zeros_like(fg); dropped = []
    for i in range(1, n):
        x, y, bw, bh, area = st[i]
        touches = x <= 2 or y <= 2 or x + bw >= w - 2 or y + bh >= h - 2
        text = bh < 80 and bw < 700 and area < 0.08 * big          # a word / price / code line
        speck = area < 0.004 * big
        line = (bw <= 16 and bh > 0.25 * h) or (bh <= 16 and bw > 0.25 * w)
        sliver = (bw < 0.2 * w and (x <= 2 or x + bw >= w - 2)) or (bh < 0.2 * h and (y <= 2 or y + bh >= h - 2))
        neighbour = touches and (area < 0.3 * big or sliver) and i != int(np.argmax(areas)) + 1
        if text or speck or neighbour or line:
            dropped.append([int(x), int(y), int(bw), int(bh)])
            continue
        keep |= lab == i
    keep &= cv2.dilate(fg.astype(np.uint8), k, iterations=2).astype(bool)
    # fill holes so white / pale parts inside a product are kept as they are
    filled = keep.astype(np.uint8) * 255
    ff = filled.copy(); cv2.floodFill(ff, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
    holes = cv2.bitwise_not(ff) > 0
    ff2 = np.pad(filled, 1); cv2.floodFill(ff2, None, (0, 0), 128)
    keep = keep | ((ff2[1:-1, 1:-1] == 0))
    ys, xs = np.where(keep)
    out = np.where(keep[..., None], a, 255).astype(np.uint8)
    h, w = keep.shape
    m = int(0.04 * max(h, w))
    box = (max(xs.min() - m, 0), max(ys.min() - m, 0), min(xs.max() + m, w), min(ys.max() + m, h))
    removed = int(((~keep) & fg).sum()) + badges + 1000 * len(texts)
    return Image.fromarray(out).crop(box), {'components': n, 'badges': badges, 'text': texts, 'removedPx': removed,
                                            'removedShare': round(removed / max(fg.sum(), 1), 3)}

if __name__ == '__main__':
    src, dst = Path(sys.argv[1]), Path(sys.argv[2]); dst.mkdir(parents=True, exist_ok=True)
    rep = {}
    for f in sorted(src.glob('*.png')):
        im, r = clean(Image.open(f)); im.save(dst / f.name); rep[f.name] = r
    json.dump(rep, open(dst / 'report.json', 'w'), indent=0)
    ch = {k: v for k, v in rep.items() if v.get('removedShare', 0) > 0.003}
    print(len(rep), 'crops,', len(ch), 'changed (stray marks removed)')
