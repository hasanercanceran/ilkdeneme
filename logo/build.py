from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

D = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
_f = {}
def font(w):
    if w not in _f:
        t = TTFont(D % w); _f[w] = (t, t.getGlyphSet(), t.getBestCmap(), t['head'].unitsPerEm, t['hmtx'])
    return _f[w]

def glyphs(text, w):
    t, gs, cmap, upm, hmtx = font(w)
    out = []
    for ch in text:
        n = cmap[ord(ch)]
        bp = BoundsPen(gs); gs[n].draw(bp)
        out.append((n, hmtx[n][0], bp.bounds))
    return out

def ink_width(text, w, size, sp):
    upm = font(w)[3]; g = glyphs(text, w)
    adv = sum(a for _, a, _ in g) * size / upm + sp * (len(g) - 1)
    lsb = g[0][2][0] * size / upm if g[0][2] else 0
    last = g[-1]; rsb = (last[1] - last[2][2]) * size / upm if last[2] else 0
    return adv - lsb - rsb

def text_path(text, w, size, x, y, sp=0, width=None):
    """glyph outlines -> one path string. If width given, tracking is solved so ink spans exactly `width`."""
    t, gs, cmap, upm, hmtx = font(w); g = glyphs(text, w)
    if width is not None:
        sp = (width - ink_width(text, w, size, 0)) / (len(g) - 1)
    s = size / upm
    pen = SVGPathPen(gs)
    cx = x - (g[0][2][0] * s)
    for n, a, b in g:
        tp = TransformPen(pen, (s, 0, 0, -s, cx, y)); gs[n].draw(tp); cx += a * s + sp
    return pen.getCommands(), sp

def ceran_path(x, y, size, width, a_color_tri):
    """C E R + custom A (mountain triangle) + N, justified to `width`. Returns (word_path, triangle_path, spacing)."""
    t, gs, cmap, upm, hmtx = font('ExtraBold'); s = size / upm
    cap = t['OS/2'].sCapHeight * s
    names = {c: glyphs(c, 'ExtraBold')[0] for c in 'CERN'}
    Aw = 0.74 * size            # custom A advance (ink width)
    ink = sum((names[c][2][2] - names[c][2][0]) * s for c in 'CERN') + Aw
    sp = (width - ink) / 4
    pen = SVGPathPen(gs)
    cx = x
    def put(c):
        nonlocal cx
        n, a, b = names[c]
        tp = TransformPen(pen, (s, 0, 0, -s, cx - b[0] * s, y)); gs[n].draw(tp)
        cx += (b[2] - b[0]) * s + sp
    for c in 'CER': put(c)
    # custom A
    H, W = cap, Aw; ax = cx; top = y - H
    stem = 0.172 * size
    a_half = 0.5 * stem * 0.98          # flat apex half-width
    cxm = ax + W / 2
    b = stem * 1.12                     # horizontal leg width
    # outer lambda; inner notch apex
    in_y_frac = (b - a_half) / (W / 2 - a_half)
    in_y = top + H * in_y_frac
    P = lambda px, py: f'{px:.2f} {py:.2f}'
    apath = ('M' + P(ax, y) + 'L' + P(cxm - a_half, top) + 'L' + P(cxm + a_half, top) + 'L' + P(ax + W, y) +
             'L' + P(ax + W - b, y) + 'L' + P(cxm, in_y + 0.0) + 'L' + P(ax + b, y) + 'Z')
    tri_h = H * 0.50; tri_w = W * 0.40
    tri = ('M' + P(cxm, y - tri_h) + 'L' + P(cxm + tri_w / 2, y) + 'L' + P(cxm - tri_w / 2, y) + 'Z')
    cx += W + sp
    put('N')
    return pen.getCommands() + apath, tri, sp, cap

MARK = '''
<defs>
  <linearGradient id="hx{u}" x1="0.1" y1="0" x2="0.9" y2="1">
    <stop offset="0" stop-color="#3CC4F4"/><stop offset=".55" stop-color="#1688CF"/><stop offset="1" stop-color="#0A4F94"/>
  </linearGradient>
  <linearGradient id="st1{u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>
  <linearGradient id="st2{u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A3F73" stop-opacity=".35"/><stop offset="1" stop-color="#062C55" stop-opacity=".75"/></linearGradient>
  <linearGradient id="hl{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="cp{u}"><path d="M100 8 L180 54 L180 146 L100 192 L20 146 L20 54 Z"/></clipPath>
</defs>
<g transform="{t}">
  <path d="M100 8 L180 54 L180 146 L100 192 L20 146 L20 54 Z" fill="url(#hx{u})" stroke="url(#hx{u})" stroke-width="12" stroke-linejoin="round"/>
  <g clip-path="url(#cp{u})">
    <path d="M0 0 H100 L20 54 Z" fill="url(#hl{u})"/>
    <path d="M0 120 C40 98 80 132 125 106 S180 92 200 98 V200 H0Z" fill="url(#st1{u})"/>
    <path d="M0 144 C50 126 100 156 200 124 V200 H0Z" fill="#fff" opacity=".20"/>
    <path d="M0 166 C60 152 130 176 200 154 V200 H0Z" fill="url(#st2{u})"/>
    <path d="M0 120 C40 98 80 132 125 106 S180 92 200 98" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>
    <path d="M0 144 C50 126 100 156 200 124" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.2"/>
  </g>
  <path d="M100 8 L180 54 L180 146 L100 192 L20 146 L20 54 Z" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" stroke-linejoin="round"/>
  <!-- gem -->
  <g stroke-linejoin="round">
    <path d="M52 62 L76 62 L90 78 L64 108 L38 78 Z" fill="#fff" fill-opacity=".20" stroke="#fff" stroke-opacity=".85" stroke-width="2"/>
    <path d="M38 78 L90 78 M52 62 L58 78 L64 108 M76 62 L70 78 L64 108 M58 78 L64 62 L70 78" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/>
    <path d="M38 78 L52 62 L58 78 Z M90 78 L76 62 L70 78 Z" fill="#fff" fill-opacity=".30"/>
    <path d="M58 78 L64 108 L70 78 Z" fill="#fff" fill-opacity=".12"/>
  </g>
  <!-- pickaxe: shadow + body -->
  <g stroke-linecap="round" stroke-linejoin="round" transform="translate(3,4)" opacity=".28">
    <line x1="62" y1="154" x2="134" y2="58" stroke="#04264A" stroke-width="9"/>
    <path d="M80 44 Q142 26 170 100 Q138 52 80 44 Z" fill="#04264A" stroke="#04264A" stroke-width="3"/>
  </g>
  <g stroke-linecap="round" stroke-linejoin="round">
    <line x1="62" y1="154" x2="134" y2="58" stroke="{handle}" stroke-width="9"/>
    <path d="M80 44 Q142 26 170 100 Q138 52 80 44 Z" fill="{head}" stroke="{head}" stroke-width="3"/>
    <circle cx="126" cy="68" r="4.2" fill="#0F6DB5"/>
  </g>
</g>'''

def mark(u, t): return MARK.format(u=u, t=t, handle="#fff", head="#fff")

def svg(w, h, body, bg):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{r}{body}</svg>'

def horizontal(dark=False, bg=True):
    W, H = 1500, 500
    X, BW = 560, 840                    # text block left edge / width
    c_a, c_b = ("#FFFFFF", "#CFE0EE") if dark else ("#A52B18", "#6A130A")
    sub = "#E6EEF5" if dark else "#27323D"
    tag = "#9DB0C2" if dark else "#6C7885"
    line = "#34485A" if dark else "#D3DAE1"
    tri = "#9DB0C2" if dark else "#6F7A86"
    acc = "#2FB6EE"
    base = 262
    word, tri_d, sp, cap = ceran_path(X, base, 215, BW, tri)
    sub_d, _ = text_path("JEOTEKNİK MÜHENDİSLİK", 'SemiBold', 47, X, 346, width=BW)
    tag_d, _ = text_path("LABORATUVAR OTOMOTİV TARIM SANAYİ VE TİCARET LTD. ŞTİ.", 'Medium', 21.5, X, 414, width=BW)
    body = f'''<defs><linearGradient id="wm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c_a}"/><stop offset="1" stop-color="{c_b}"/></linearGradient></defs>
{mark("a", "translate(66,92) scale(1.62)")}
<rect x="466" y="106" width="3" height="308" rx="1.5" fill="{acc}"/>
<path d="{word}" fill="url(#wm)" fill-rule="nonzero"/>
<path d="{tri_d}" fill="{tri}"/>
<rect x="{X}" y="{base+24}" width="84" height="6" rx="3" fill="{acc}"/>
<path d="{sub_d}" fill="{sub}"/>
<rect x="{X}" y="372" width="{BW}" height="1.6" fill="{line}"/>
<path d="{tag_d}" fill="{tag}"/>'''
    return svg(W, H, body, ("#0D1824" if dark else "#FFFFFF") if bg else None), sp, cap

def icon(dark=False):
    return svg(300, 300, mark("b", "translate(0,0) scale(1.5)"), "#0D1824" if dark else "#FFFFFF")

if __name__ == '__main__':
    for name, dark in (("ceran-logo", False), ("ceran-logo-dark", True)):
        s, sp, cap = horizontal(dark); open(name + ".svg", "w").write(s); print(name, "tracking", round(sp, 1), "cap", round(cap, 1))
    open("ceran-logo-transparent.svg", "w").write(horizontal(False, bg=False)[0])
    open("ceran-icon.svg", "w").write(icon())
