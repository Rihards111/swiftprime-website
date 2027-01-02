"""Place a real flat label onto the BLANK label of a photo (Gemini scene), wrapped around a cylinder,
with the photo's own light and shadow. Generic version of the Dabas / BB Factory method (Job descriptions §9).

  python3 place_label.py scene.jpg label.png out.jpg [params.json]

Without params.json it finds the blank label by itself (largest bright, flat, low-colour area) and fits the
curve of its top and bottom edge. It always writes out.jpg, out-label.jpg (close-up for the letter check) and
out-params.json (what it used – edit and pass back to adjust). Gemini never touches the label: the letters
come only from label.png.
"""
import sys, json
import numpy as np, cv2
from PIL import Image, ImageOps


def detect(G):
    """Blank label = the largest bright, low-saturation, smooth region near the middle. Returns params."""
    H, W = G.shape[:2]
    hsv = cv2.cvtColor(G.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    gray = cv2.cvtColor(G.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    var = cv2.GaussianBlur(gray * gray, (0, 0), 3) - cv2.GaussianBlur(gray, (0, 0), 3) ** 2
    cand = ((hsv[..., 1] < 60) & (hsv[..., 2] > np.percentile(hsv[..., 2], 60)) & (var < 60)).astype(np.uint8)
    cand = cv2.morphologyEx(cand, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(cand)
    best, score = None, 0
    for i in range(1, n):
        x, y, w, h, a = stats[i]
        if w < W * 0.08 or h < H * 0.05 or a < 0.5 * w * h:
            continue
        if x <= 2 or y <= 2 or x + w >= W - 2 or y + h >= H - 2:   # touches the edge = background, not a label
            continue
        s = a * (1 - abs(cent[i][0] / W - 0.5))          # big and near the middle
        if s > score:
            best, score = i, s
    if best is None:
        raise SystemExit('no blank label found – give params.json')
    x, y, w, h, _ = stats[best]
    m = lab == best
    cx, R = x + w / 2.0, w / 2.0 * 1.04
    cols = [c for c in range(int(x + w * 0.1), int(x + w * 0.9)) if m[:, c].any()]
    th = np.arcsin(np.clip((np.array(cols) - cx) / R, -1, 1)); c = np.cos(th)
    tops = np.array([np.argmax(m[:, k]) for k in cols], dtype=np.float32)
    bots = np.array([H - 1 - np.argmax(m[::-1, k]) for k in cols], dtype=np.float32)
    A = np.vstack([np.ones_like(c), c]).T
    at, bt = np.linalg.lstsq(A, tops, rcond=None)[0]
    ab, bb = np.linalg.lstsq(A, bots, rcond=None)[0]
    return {'cx': float(cx), 'R': float(R), 'at': float(at), 'bt': float(bt), 'ab': float(ab), 'bb': float(bb),
            'x0': float(x + 2), 'x1': float(x + w - 2), 'scale': 0.92, 'shift': 0.0}


def place(scene, label, out, params=None):
    G = np.array(ImageOps.exif_transpose(Image.open(scene)).convert('RGB')).astype(np.float32)
    F = np.array(Image.open(label).convert('RGB')).astype(np.float32)
    FH, FW = F.shape[:2]
    p = params or detect(G)
    H, W = G.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    th = np.arcsin(np.clip((xx - p['cx']) / p['R'], -1, 1)); c = np.cos(th)
    yt = p['at'] + p['bt'] * c; yb = p['ab'] + p['bb'] * c
    mask = ((xx >= p['x0']) & (xx <= p['x1']) & (yy >= yt) & (yy <= yb)).astype(np.float32)
    band = float(np.median((yb - yt)[mask > 0])) if mask.any() else 1.0
    th0 = np.arcsin(np.clip((p['x0'] - p['cx']) / p['R'], -1, 1)); th1 = np.arcsin(np.clip((p['x1'] - p['cx']) / p['R'], -1, 1))
    arc = p['R'] * (th1 - th0)                             # visible width of the blank, along the curve
    s = min(band / FH, arc / FW)                           # the whole label always fits (height or width decides)
    u = (p['R'] * th) / s + FW / 2 + p.get('shift', 0.0)  # arc length → label x (centre of label at cx)
    v = ((yy - yt) / np.maximum(yb - yt, 1) - 0.5) * (band / (FH * s)) * FH + FH / 2
    k = p.get('scale', 0.92)                               # a little margin inside the blank
    u = (u - FW / 2) / k + FW / 2; v = (v - FH / 2) / k + FH / 2
    paper_label = np.median(F[:max(5, FH // 20), :].reshape(-1, 3), axis=0)
    lab = cv2.remap(F, u.astype(np.float32), v.astype(np.float32), cv2.INTER_CUBIC,
                    borderMode=cv2.BORDER_CONSTANT, borderValue=tuple(float(x) for x in paper_label))
    light = cv2.GaussianBlur(cv2.dilate(G, np.ones((9, 9), np.uint8)), (0, 0), 8)   # the photo's own light on the blank
    res = cv2.GaussianBlur(np.clip(lab / np.maximum(paper_label, 1) * light, 0, 255), (0, 0), 0.6)
    a = cv2.GaussianBlur(mask, (0, 0), 1.2)[..., None]
    outimg = (G * (1 - a) + res * a).astype(np.uint8)
    Image.fromarray(outimg).save(out, quality=94)
    ys, xs = np.where(mask > 0)
    if len(xs):
        y0, y1, x0, x1 = max(0, ys.min() - 20), min(H, ys.max() + 20), max(0, xs.min() - 20), min(W, xs.max() + 20)
        Image.fromarray(outimg[y0:y1, x0:x1]).save(out.rsplit('.', 1)[0] + '-label.jpg', quality=95)
    json.dump(p, open(out.rsplit('.', 1)[0] + '-params.json', 'w'), indent=1)
    return p


if __name__ == '__main__':
    prm = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else None
    print(json.dumps(place(sys.argv[1], sys.argv[2], sys.argv[3], prm)))
