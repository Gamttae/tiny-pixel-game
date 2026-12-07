"""Level authoring source for tiny-pixel-game.

The playable level is authored here as a readable grid, then RLE-encoded
(run-length encoded) by scripts/build.py and inlined into index.html as a
single string. Decoding happens at load time in src/main.js.

Legend: '.' empty  '#' ground  '=' platform  '?' bonus block  'B' used block
        'C' coin   'S' spike   'E' enemy     'P' player spawn 'F' goal flag
"""

COLS = 96
ROWS = 11


def build_rows():
    r = [["."] * COLS for _ in range(ROWS)]

    def ground(a, b):
        for x in range(a, b):
            r[9][x] = "#"
            r[10][x] = "#"

    # Ground with pits to jump over.
    ground(0, 20)
    ground(22, 38)
    ground(40, 55)
    ground(58, 70)
    ground(72, 96)

    def plat(y, a, b):
        for x in range(a, b):
            r[y][x] = "="

    plat(7, 8, 12)
    plat(5, 14, 18)
    plat(7, 24, 28)
    plat(4, 30, 34)
    plat(7, 44, 48)
    plat(5, 50, 54)
    plat(7, 62, 66)
    plat(4, 74, 78)
    plat(7, 84, 88)

    def coins(y, xs):
        for x in xs:
            r[y][x] = "C"

    coins(6, [9, 10])
    coins(4, [15, 16])
    coins(6, [25, 26])
    coins(3, [31, 32])
    coins(6, [45, 46])
    coins(4, [51, 52])
    coins(6, [63, 64])
    coins(3, [75, 76])
    coins(8, [85, 86])
    # Coins floating over the pits reward the jump.
    coins(8, [21, 39, 56, 71])

    for x in (34, 35, 60, 61):
        r[8][x] = "S"  # spikes sit on the ground (row 9)

    for x in (12, 28, 48, 66, 80):
        r[8][x] = "E"  # enemies patrol the ground

    for x in (18, 36, 58):
        r[6][x] = "?"  # bonus blocks: bump from below for a coin

    r[8][2] = "P"   # player spawn
    r[8][92] = "F"  # goal flag
    return ["".join(row) for row in r]


def rle_encode(rows):
    """Run-length encode each row: <count><char> runs, rows joined by '/'.

    A count is decimal digits; tile chars are never digits, so decoding is
    unambiguous. Example: '96.' = 96 empty tiles.
    """
    out = []
    for row in rows:
        enc, i = [], 0
        while i < len(row):
            j = i
            while j < len(row) and row[j] == row[i]:
                j += 1
            enc.append(str(j - i) + row[i])
            i = j
        out.append("".join(enc))
    return "/".join(out)


LEVEL_ROWS = build_rows()
LEVEL_RLE = rle_encode(LEVEL_ROWS)

if __name__ == "__main__":
    assert all(len(row) == COLS for row in LEVEL_ROWS), "row width != 96"
    assert len(LEVEL_ROWS) == ROWS
    print("raw rows   :", sum(len(row) for row in LEVEL_ROWS), "chars")
    print("RLE string :", len(LEVEL_RLE), "chars")
    print(LEVEL_RLE)
