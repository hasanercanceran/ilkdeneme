MARK = '''
<defs>
  <linearGradient id="g{u}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#2DB4EA"/><stop offset="1" stop-color="#0A5C9E"/>
  </linearGradient>
  <clipPath id="c{u}"><path d="M100 10 L178 55 L178 145 L100 190 L22 145 L22 55 Z" stroke-linejoin="round"/></clipPath>
</defs>
<g transform="{t}">
  <path d="M100 10 L178 55 L178 145 L100 190 L22 145 L22 55 Z" fill="url(#g{u})" stroke="url(#g{u})" stroke-width="10" stroke-linejoin="round"/>
  <g clip-path="url(#c{u})">
    <path d="M10 118 C55 92 95 128 140 104 S190 96 200 98 V200 H10Z" fill="#fff" opacity=".16"/>
    <path d="M10 146 C60 126 105 158 200 128 V200 H10Z" fill="#fff" opacity=".22"/>
    <path d="M10 170 C70 156 130 178 200 158 V200 H10Z" fill="#06355F" opacity=".55"/>
  </g>
  <path d="M100 10 L178 55 L178 145 L100 190 L22 145 L22 55 Z" fill="none" stroke="url(#g{u})" stroke-width="10" stroke-linejoin="round"/>
  <!-- pickaxe -->
  <g stroke-linecap="round" stroke-linejoin="round">
    <line x1="62" y1="154" x2="134" y2="58" stroke="{handle}" stroke-width="9"/>
    <path d="M80 44 Q142 26 170 100 Q138 52 80 44 Z" fill="{head}" stroke="{head}" stroke-width="3"/>
  </g>
  <!-- gem facet -->
  <path d="M62 78 L80 62 L98 78 L80 100 Z" fill="#fff" opacity=".28"/>
</g>'''

def mark(u, t, handle="#fff", head="#fff"):
    return MARK.format(u=u, t=t, handle=handle, head=head)

def svg(w, h, body, bg=None):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Inter, \'Helvetica Neue\', Arial, sans-serif">{r}{body}</svg>'

def horizontal(dark=False):
    c1 = "#FFFFFF" if dark else "#7E1B0E"   # CERAN
    c2 = "#E8EDF2" if dark else "#2F3A45"   # subtitle
    c3 = "#9FB0C0" if dark else "#6B7886"   # tagline
    line = "#3B4A59" if dark else "#D5DBE1"
    acc = "#2DB4EA"
    body = mark("a", "translate(30,40) scale(1.05)")
    body += f'''
<rect x="268" y="70" width="3" height="160" rx="1.5" fill="{acc}"/>
<text x="300" y="148" font-size="104" font-weight="800" letter-spacing="6" fill="{c1}">CERAN</text>
<rect x="304" y="168" width="64" height="5" rx="2.5" fill="{acc}"/>
<text x="302" y="206" font-size="33" font-weight="600" letter-spacing="9.6" fill="{c2}">JEOTEKNİK MÜHENDİSLİK</text>
<rect x="304" y="224" width="632" height="1.5" fill="{line}"/>
<text x="303" y="250" font-size="14.5" font-weight="500" letter-spacing="3.4" fill="{c3}">LABORATUVAR OTOMOTİV TARIM SANAYİ VE TİCARET LTD. ŞTİ.</text>'''
    return svg(1000, 280, body, "#0E1A26" if dark else "#FFFFFF")

def icon(dark=False):
    return svg(240, 240, mark("b", "translate(20,20)"), "#0E1A26" if dark else "#FFFFFF")

open("ceran-logo.svg","w").write(horizontal())
open("ceran-logo-dark.svg","w").write(horizontal(True))
open("ceran-icon.svg","w").write(icon())
