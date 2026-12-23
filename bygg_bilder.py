from PIL import Image
import os

UT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bilder')

PAL = {
    'A': '#000000', 'B': '#bf00ff', 'C': '#ea00ff', 'D': '#ff00dd', 'N': '#d900ff',
    'E': '#ff000d', 'F': '#ff7b00', 'G': '#ffaa00', 'H': '#49b80d', 'I': '#0095ff',
    'J': '#00d0ff', 'K': '#00ff37', 'L': '#184400', 'M': '#eeff00',
    'b': '#564739', 'c': '#ffe8b6', 'd': '#000000', 'e': '#007e73', 'f': '#ffffff',
    'g': '#2bc9bc', 'h': '#a88b56', 'k': '#dd8c3c', 'a': '#003b19', 'i': '#1d683c',
    'j': '#53a173', 'l': '#00322d', 'n': '#7f6f94', 'o': '#a898bd', 'w': '#ffffff',
    's': '#c9a9d6', 'r': '#d33a3a', 't': '#564739',
    'm': '#f6d0f7', 'q': '#d9acdb', 'y': '#fffcd6',
}
# bakgrundsfärger (moln, måne, stjärna) har egna bokstäver
BG = {'j': '#fedfff', 'm': '#f6d0f7', 'o': '#e4bde5', 'q': '#d9acdb', 't': '#e4c0e5',
      'a': '#fffcdf', 'b': '#fff8ad', 'y': '#fffcd6', 'w': '#ffffff'}


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def png(rader, pal, sokvag):
    h = len(rader)
    w = max(len(r) for r in rader)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for j, r in enumerate(rader):
        for i, c in enumerate(r):
            if c != '.':
                im.putpixel((i, j), hexrgb(pal[c]))
    os.makedirs(os.path.dirname(sokvag), exist_ok=True)
    im.save(sokvag)
    return im.size


def tom(w, h):
    return [['.'] * w for _ in range(h)]


def som_rader(g):
    return [''.join(r) for r in g]


# ---------- Figurer ----------
SIDA = ["...HHHHHHH......", "..HHHHHHHHH.....", ".HHHHHHHHHH.....", ".bbbbbAAAAA.....",
        ".AAAAAABBBB.....", ".AAAAAANNNN.....", ".bbbccADDDD.....", ".bbbbccAAAA.....",
        "..bbbccccc......", ".....HLL........", ".....HLLL.A.....", ".....HHLLkk.....",
        ".....HHH.kk.....", "......LL..A.....", "......LL..A.....", "......LLLAA..AA.",
        ".AAAAAAAAAAAAAA."]
STAND = ["...aaaaaaaaaa...", "..aaaaaaaaaaaa..", ".aaaaaaaaaaaaaa.", ".bbbccccccccbbb.",
         ".bbcddccccddcbb.", ".cbcefccccfecbc.", ".cccggccccggccc.", "..ccccchhccccc..",
         "...cccccccccc...", "....ijjjjjji....", "...iijjjjjjii...", "...iijjjjjjii...",
         "..kkijjjjjjikk..", "..kk.aaaaaa.kk..", ".....aa..aa.....", "....aaa..laa...."]
HOPP = ["....aaaaaaaaaa....", "...aaaaaaaaaaaa...", "..aaaaaaaaaaaaaa..", "..bbbccccccccbbb..",
        "..bbcddccccddcbb..", "..cbcefccccfecbc..", "..cccggccccggccc..", "...ccccchhccccc...",
        ".d..cccccccccc..d.", ".kkiiijjjjjjiiikk.", ".kkiiijjjjjjiiikk.", ".d....jjjjjj....d.",
        ".d....jjjjjj....d.", "ddd...aaaaaa...ddd", "......aa..aa......", "dd...aaa..laa...dd",
        "dddddddddddddddddd"]


def omfarga(rader):
    """Samma gröna färger som i den senaste sidofiguren."""
    ut = []
    for i, r in enumerate(rader):
        ny = ''
        for c in r:
            if i < 3:
                ny += 'H' if c == 'a' else c
            else:
                ny += {'a': 'L', 'j': 'H', 'i': 'L', 'l': 'L'}.get(c, c)
        ut.append(ny)
    return ut


STAND = omfarga(STAND)
HOPP = omfarga(HOPP)

# sidokroppen: glasögonens pixlar ersätts med det som sitter under dem
SIDA_KROPP = [list(r) for r in SIDA]
fyll = {
    3: {6: 'b', 7: 'c', 8: 'c', 9: 'c', 10: 'c'},
    4: {1: 'b', 2: 'b', 3: 'b', 4: 'b', 5: 'b', 6: 'c', 7: 'c', 8: 'c', 9: 'c', 10: 'c'},
    5: {1: 'b', 2: 'b', 3: 'b', 4: 'c', 5: 'b', 6: 'c', 7: 'c', 8: 'c', 9: 'c', 10: 'c'},
    6: {6: 'c', 7: 'c', 8: 'c', 9: 'c', 10: 'c'},
    7: {7: 'c', 8: 'c', 9: 'c', 10: 'c'},
}
for rad, kol in fyll.items():
    for c, tecken in kol.items():
        SIDA_KROPP[rad][c] = tecken
SIDA_KROPP = som_rader(SIDA_KROPP)

# glasögon som egna lager, samma storlek som respektive pose
FARGER = {'mag': ('B', 'N', 'D', 'C'), 'bla': ('H', 'I', 'J', 'I'),
          'rod': ('E', 'F', 'G', 'F'), 'gron': ('K', 'L', 'M', 'L')}
def glasogon_sida(f, w, h):
    a, b, c, _ = FARGER[f]
    g = tom(w, h)
    rader = {
        3: {6: 'A', 7: 'A', 8: 'A', 9: 'A', 10: 'A'},
        4: {**{i: 'A' for i in range(1, 7)}, **{i: a for i in range(7, 11)}},
        5: {**{i: 'A' for i in range(1, 7)}, **{i: b for i in range(7, 11)}},
        6: {6: 'A', **{i: c for i in range(7, 11)}},
        7: {7: 'A', 8: 'A', 9: 'A', 10: 'A'},
    }
    for r, kol in rader.items():
        for x, t in kol.items():
            g[r][x] = t
    return som_rader(g)


def glasogon_fram(f, w, h, c0):
    a, _, c, b = FARGER[f]
    fram = [".AAAAAAAAAAAA.", "AA" + a * 10 + "AA", "AA" + b * 10 + "AA",
            ".A" + c * 4 + "AA" + c * 4 + "A.", "..AAAA..AAAA.."]
    g = tom(w, h)
    for k, rad in enumerate(fram):
        for i, t in enumerate(rad):
            if t != '.':
                g[3 + k][c0 + i] = t
    return som_rader(g)


# palett för glasögonens linsfärger per variant
PALG = dict(PAL)
PALG.update({'B': '#bf00ff', 'C': '#ea00ff', 'D': '#ff00dd', 'N': '#d900ff',
             'E': '#ff000d', 'F': '#ff7b00', 'G': '#ffaa00', 'H': '#1e00ff',
             'I': '#0095ff', 'J': '#00d0ff', 'K': '#00ff37', 'L': '#a6ff00', 'M': '#eeff00'})
PAL_KROPP = dict(PAL)
PAL_KROPP.update({'H': '#49b80d', 'L': '#184400'})

mal = os.path.join(UT, 'figur_gammal')  # de gamla figurerna, så att de nya inte skrivs över
print('kropp_sida', png(SIDA_KROPP, PAL_KROPP, os.path.join(mal, 'kropp_sida.png')))
print('kropp_stand', png(STAND, PAL_KROPP, os.path.join(mal, 'kropp_stand.png')))
print('kropp_hopp', png(HOPP, PAL_KROPP, os.path.join(mal, 'kropp_hopp.png')))
for f in FARGER:
    png(glasogon_sida(f, 16, 17), PALG, os.path.join(mal, 'glasogon_%s_sida.png' % f))
    png(glasogon_fram(f, 16, 16, 1), PALG, os.path.join(mal, 'glasogon_%s_stand.png' % f))
    png(glasogon_fram(f, 18, 17, 2), PALG, os.path.join(mal, 'glasogon_%s_hopp.png' % f))

# ---------- Hinder (platshållare) ----------
ws = [1, 3, 5, 3, 5, 7]
trad = []
for w in ws:
    p = '.' * ((7 - w) // 2)
    trad.append(p + ('j' if w == 1 else 'j' + 'i' * (w - 2) + 'a') + p)
trad += ['..ttt..', '..ttt..']
sten = ["..nnn...", ".nooonn.", "nnoonnnn"]


def kontur(s):
    w = len(s[0]) + 2
    p = ['.' * w] + ['.' + r + '.' for r in s] + ['.' * w]
    o = [list(r) for r in p]
    for j in range(len(p)):
        for i in range(w):
            if p[j][i] == '.':
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    jj, ii = j + dy, i + dx
                    if 0 <= jj < len(p) and 0 <= ii < w and p[jj][ii] == 'w':
                        o[j][i] = 's'
    return [''.join(r) for r in o]


snogubbe = kontur([".wwww.", "wwnnww", "..rr..", ".wwww.", "wwwwww", "wwwwww", ".wwww."])
h = os.path.join(UT, 'hinder')
print('trad', png(trad, PAL, os.path.join(h, 'trad.png')))
print('sten', png(sten, PAL, os.path.join(h, 'sten.png')))
print('snogubbe', png(snogubbe, PAL, os.path.join(h, 'snogubbe.png')))

# ---------- Bakgrund (från din egen bild) ----------
MOLN = [".......jjj.....................................................",
        "......jjjj.jjj.................................................",
        ".....mmmmjjjjjj...................................jjjj.......jj",
        "....mooommmmmmjjjj..............................jjjjmmmm....jjm",
        "....ooooooooommmjjjjjjj........................jjjmmmooo.....mq",
        "....qoooooooooommmmmmjjjj...................jjjjmmmoooooo......",
        ".....qqqqooooooooott...................jjjjjjjjmmooooooooo.....",
        "jjj....qqqq..........................jjjjmmmmmmmooooqqqjjjjmm..",
        "mmjj..................................mmmmoooooooooqqjjmmmmmooo",
        "qom......................jjjjjjj.......oooqqqqq..qqqomoooooooqq",
        "........................mmmmmmmjjj..................oqqqqqqqqq."]
MANE = ["....aaab.....", "...aabbab....", "..aabbbabb...", ".aaaaabbbbb..", ".aaabbaabbb..",
        ".aabbabbbab..", ".aaabbbabbb..", "..aaaaabbb...", "...aaaaab....", "....aaab....."]
STJARNA = ["...y...", "..ywy..", "...y..."]
b = os.path.join(UT, 'bakgrund')
print('moln', png(MOLN, BG, os.path.join(b, 'moln.png')))
print('mane', png(MANE, BG, os.path.join(b, 'mane.png')))
print('stjarna', png(STJARNA, BG, os.path.join(b, 'stjarna.png')))
