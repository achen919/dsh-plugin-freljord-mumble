"""Draw the illustrative preview cards in assets/.

These are layout mock-ups, not screenshots. All copy in the PNGs is drawn here
so the pictures can be regenerated after a wording change.

    python docs/make-preview.py

Needs Pillow and the Microsoft YaHei / Consolas fonts that ship with Windows.
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)

FONT_DIR = Path("C:/Windows/Fonts")
REGULAR = FONT_DIR / "msyh.ttc"
BOLD = FONT_DIR / "msyhbd.ttc"
MONO = FONT_DIR / "consola.ttf"

SCALE = 2

INK = (19, 38, 60, 255)
MUTED = (86, 108, 132, 255)
FAINT = (125, 145, 165, 255)
BLUE = (40, 119, 214, 255)
BLUE_DARK = (15, 78, 143, 255)
BLUE_SOFT = (222, 239, 255, 255)
PALE_BLUE = (242, 248, 255, 255)
BORDER = (213, 229, 243, 255)
WHITE = (255, 255, 255, 255)
ORANGE = (241, 103, 45, 255)
ORANGE_SOFT = (255, 238, 222, 255)


class Card:
    def __init__(self, width: int, height: int, top=(225, 241, 255), bottom=(248, 252, 255)) -> None:
        self.w, self.h = width, height
        self.size = (width * SCALE, height * SCALE)
        image = Image.new("RGBA", self.size)
        draw = ImageDraw.Draw(image)
        for y in range(self.size[1]):
            t = y / (self.size[1] - 1)
            color = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
            draw.line([(0, y), (self.size[0], y)], fill=color)
        self.image = image
        self.draw = draw
        self._fonts: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}
        self._decorate()

    def px(self, value: float) -> int:
        return int(round(value * SCALE))

    def font(self, size: int, *, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont:
        path = str(MONO if mono else BOLD if bold else REGULAR)
        key = (path, size)
        if key not in self._fonts:
            self._fonts[key] = ImageFont.truetype(path, self.px(size))
        return self._fonts[key]

    def _decorate(self) -> None:
        overlay = Image.new("RGBA", self.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(overlay)
        circles = [
            (self.w * 0.93, -20, 230, (153, 207, 255, 96)),
            (-50, self.h * 0.96, 260, (255, 213, 165, 84)),
            (self.w * 1.01, self.h * 0.82, 145, (190, 226, 255, 120)),
        ]
        for cx, cy, radius, fill in circles:
            rr = self.px(radius)
            d.ellipse(
                [self.px(cx) - rr, self.px(cy) - rr, self.px(cx) + rr, self.px(cy) + rr],
                fill=fill,
            )
        overlay = overlay.filter(ImageFilter.GaussianBlur(self.px(30)))
        self.image = Image.alpha_composite(self.image, overlay)
        self.draw = ImageDraw.Draw(self.image)

    def text(self, x: float, y: float, value: str, size: int, fill=INK, *, bold: bool = False,
             mono: bool = False, anchor: str = "lt") -> None:
        self.draw.text(
            (self.px(x), self.px(y)), value, font=self.font(size, bold=bold, mono=mono),
            fill=fill, anchor=anchor,
        )

    def width(self, value: str, size: int, *, bold: bool = False, mono: bool = False) -> float:
        return self.draw.textlength(value, font=self.font(size, bold=bold, mono=mono)) / SCALE

    def rect(self, x: float, y: float, w: float, h: float, *, radius: float = 0,
             fill=WHITE, outline=None, width: float = 1) -> None:
        box = [self.px(x), self.px(y), self.px(x + w), self.px(y + h)]
        self.draw.rounded_rectangle(
            box, radius=self.px(radius), fill=fill, outline=outline,
            width=max(1, self.px(width)) if outline else 1,
        )

    def shadow(self, x: float, y: float, w: float, h: float, *, radius: float = 28,
               blur: float = 20, dy: float = 12, alpha: int = 42) -> None:
        layer = Image.new("RGBA", self.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.rounded_rectangle(
            [self.px(x), self.px(y + dy), self.px(x + w), self.px(y + h + dy)],
            radius=self.px(radius), fill=(20, 75, 130, alpha),
        )
        layer = layer.filter(ImageFilter.GaussianBlur(self.px(blur)))
        self.image = Image.alpha_composite(self.image, layer)
        self.draw = ImageDraw.Draw(self.image)

    def line(self, x1: float, y1: float, x2: float, y2: float, fill=BORDER, width: float = 1) -> None:
        self.draw.line([self.px(x1), self.px(y1), self.px(x2), self.px(y2)],
                       fill=fill, width=max(1, self.px(width)))

    def circle(self, cx: float, cy: float, radius: float, fill, outline=None, width: float = 1) -> None:
        self.draw.ellipse(
            [self.px(cx - radius), self.px(cy - radius), self.px(cx + radius), self.px(cy + radius)],
            fill=fill, outline=outline, width=max(1, self.px(width)) if outline else 1,
        )

    def snowflake(self, cx: float, cy: float, radius: float, color=BLUE_DARK, width: float = 3) -> None:
        for angle in (30, 90, 150):
            rad = math.radians(angle)
            dx, dy = math.cos(rad) * radius, math.sin(rad) * radius
            self.line(cx - dx, cy - dy, cx + dx, cy + dy, fill=color, width=width)
            for tip in (1, -1):
                bx, by = cx + tip * dx * 0.58, cy + tip * dy * 0.58
                for branch in (-0.55, 0.55):
                    br = rad + math.pi / 2 + branch
                    bl = radius * 0.32
                    self.line(bx, by, bx + math.cos(br) * bl, by + math.sin(br) * bl, fill=color, width=width)

    def wrap(self, value: str, max_width: float, size: int, *, bold: bool = False) -> list[str]:
        lines: list[str] = []
        current = ""
        for char in value:
            if char == "\n":
                lines.append(current)
                current = ""
                continue
            candidate = current + char
            if current and self.width(candidate, size, bold=bold) > max_width:
                lines.append(current)
                current = char
            else:
                current = candidate
        if current:
            lines.append(current)
        return lines

    def paragraph(self, x: float, y: float, value: str, max_width: float, size: int,
                  line_height: int, fill=INK, *, bold: bool = False) -> float:
        for line in self.wrap(value, max_width, size, bold=bold):
            self.text(x, y, line, size, fill, bold=bold)
            y += line_height
        return y

    def pill(self, x: float, y: float, label: str, size: int, *, fg=BLUE_DARK, bg=(255, 255, 255, 232),
             outline=None, pad_x: float = 22, h: float = 44, bold: bool = False) -> float:
        width = self.width(label, size, bold=bold) + pad_x * 2
        self.rect(x, y, width, h, radius=h / 2, fill=bg, outline=outline)
        self.text(x + width / 2, y + h / 2 - 1, label, size, fg, bold=bold, anchor="mm")
        return width

    def header(self, tag: str) -> None:
        self.rect(56, 50, 56, 56, radius=18, fill=(212, 237, 255, 255), outline=(141, 197, 237, 255), width=2)
        self.snowflake(84, 78, 17, BLUE_DARK, 3)
        self.text(130, 60, "弗雷尔卓德口癖", 30, BLUE_DARK, bold=True)
        tag_width = self.width(tag, 22) + 44
        self.pill(self.w - 56 - tag_width, 55, tag, 22, fg=MUTED, outline=BORDER, pad_x=22, h=42, bold=False)

    def footer(self, note: str) -> None:
        self.text(56, self.h - 50, note, 20, FAINT)
        self.text(self.w - 56, self.h - 50, "Freljord Mumble", 20, BLUE, bold=True, anchor="rt")

    def save(self, name: str) -> None:
        final = self.image.convert("RGB").resize((self.w, self.h), Image.Resampling.LANCZOS)
        path = OUT / name
        final.save(path, optimize=True)
        print(f"wrote {path} ({path.stat().st_size // 1024} KB)")


def slider(c: Card, x: float, y: float, width: float, fraction: float) -> None:
    knob = x + width * fraction
    c.rect(x, y - 4, width, 8, radius=4, fill=(216, 229, 241, 255))
    c.rect(x, y - 4, max(8, width * fraction), 8, radius=4, fill=BLUE)
    c.circle(knob, y, 15, WHITE, outline=BLUE, width=5)


def toggle(c: Card, x: float, y: float) -> None:
    c.rect(x, y, 64, 34, radius=17, fill=BLUE)
    c.circle(x + 47, y + 17, 13, WHITE)


def preview_reply() -> None:
    c = Card(1080, 1350)
    c.header("效果预览")

    c.text(56, 140, "AI 正改着周报，", 70, INK, bold=True)
    c.text(56, 232, "写着写着突然——", 70, INK, bold=True)
    c.circle(932, 252, 68, ORANGE_SOFT)
    c.text(932, 249, "?!", 66, ORANGE, bold=True, anchor="mm")

    c.shadow(48, 356, 984, 742, radius=32, blur=24, alpha=44)
    c.rect(48, 356, 984, 742, radius=32, fill=WHITE, outline=(223, 236, 248, 255), width=2)
    c.line(48, 432, 1032, 432, fill=(230, 240, 250, 255), width=2)
    for idx, color in enumerate(((255, 107, 107, 255), (255, 195, 75, 255), (65, 200, 135, 255))):
        c.circle(88 + idx * 28, 394, 8, color)
    c.text(540, 393, "DeepSeek Harness", 21, MUTED, anchor="mt")

    bubble_text = "帮我把这段周报改得像干了实事"
    bubble_w = c.width(bubble_text, 32) + 64
    c.rect(1000 - bubble_w, 458, bubble_w, 76, radius=25, fill=(223, 238, 255, 255))
    c.text(1000 - bubble_w + 32, 494, bubble_text, 32, INK, anchor="lm")

    x, max_width = 88, 872
    y = 558
    y = c.paragraph(x, y, "先把“完成了相关工作”这种虚话，\n换成你真正交付的东西：", max_width, 34, 53)
    y += 8
    c.rect(x, y, 900, 74, radius=18, fill=PALE_BLUE, outline=(216, 232, 247, 255), width=2)
    c.rect(x, y + 13, 5, 48, radius=3, fill=BLUE)
    c.text(x + 28, y + 36, "本周上线了登录重构，补齐了 3 个异常测试。", 30, BLUE_DARK, anchor="lm")
    y += 74 + 22
    c.text(x, y, "再补一个对比：“出错率从 8% 降到 2%”。", 34, INK)
    y += 53 + 18

    c.text(x, y, "冷崩冷崩一冷崩", 54, INK, bold=True)
    phrase_width = c.width("冷崩冷崩一冷崩", 54, bold=True)
    c.line(x + 2, y + 69, x + phrase_width - 1, y + 69, fill=ORANGE, width=5)
    c.text(x + phrase_width + 24, y + 45, "← 突然插入的口癖", 24, ORANGE, bold=True)
    y += 69 + 30

    c.text(x, y, "其他几条我直接标在文档里了，改完读一遍，", 34, INK)
    y += 53
    c.text(x, y, "看顺不顺口就行。", 34, INK)

    c.text(56, 1132, "默认 40% 的回答会中招", 31, INK, bold=True)
    c.text(56, 1181, "选中后一半夹在句间、一半放结尾。每次最多一句，没抽中就完全正常。", 25, MUTED)
    c.footer("效果示意 · 实际口癖由抽签决定")
    c.save("demo-reply.png")


def preview_input() -> None:
    c = Card(1080, 1350)
    c.header("效果预览")

    c.text(56, 140, "你发给 AI 的话，", 68, INK, bold=True)
    c.text(56, 228, "有时会多出一句。", 68, INK, bold=True)
    c.text(58, 329, "不是气泡上的装饰，是模型真的会读到的内容。", 28, MUTED)

    c.shadow(56, 402, 968, 706, radius=32, blur=24, alpha=40)
    c.rect(56, 402, 968, 706, radius=32, fill=(255, 255, 255, 242), outline=(222, 235, 247, 255), width=2)

    c.circle(108, 462, 7, BLUE)
    c.text(128, 447, "你打的", 27, BLUE_DARK, bold=True)
    original = "帮我把这份周报压成三句话，数据都留着。"
    c.rect(112, 498, 876, 82, radius=25, fill=(221, 237, 255, 255))
    c.text(144, 539, original, 34, INK, anchor="lm")

    c.circle(540, 627, 25, ORANGE)
    c.text(540, 625, "↓", 30, WHITE, bold=True, anchor="mm")
    c.pill(580, 604, "这一次，插件抽中了", 22, fg=ORANGE, bg=ORANGE_SOFT, pad_x=20, h=44)

    c.circle(108, 708, 7, ORANGE)
    c.text(128, 693, "模型实际收到的", 27, ORANGE, bold=True)
    c.rect(112, 742, 876, 230, radius=25, fill=(230, 243, 255, 255), outline=(229, 158, 110, 255), width=2)
    c.text(144, 786, original, 34, INK)
    c.text(144, 858, "我呜哩耶嘿哈撒给，我是废废以废废", 42, ORANGE, bold=True)
    c.line(144, 925, 894, 925, fill=(208, 229, 248, 255), width=2)
    c.text(144, 939, "同一个输入框，到模型那儿就多了一句。", 25, MUTED)

    c.text(62, 1140, "默认 25% 的概率，一半夹在句间、一半缀在结尾。", 27, INK, bold=True)
    c.text(62, 1188, "只处理新的人类文本消息；不碰工具返回、系统通知和超长内容。", 24, MUTED)
    c.footer("效果示意 · 插件插入，模型可真的看到")
    c.save("demo-input.png")


def preview_usage() -> None:
    c = Card(1080, 1350)
    c.header("上手图")

    c.text(56, 140, "不用改代码，", 68, INK, bold=True)
    c.text(56, 228, "设置里直接调。", 68, INK, bold=True)
    c.text(58, 329, "打开「设置 → 弗雷尔卓德小调」，或从插件详情页进去。", 28, MUTED)

    c.shadow(56, 398, 968, 730, radius=30, blur=24, alpha=38)
    c.rect(56, 398, 968, 730, radius=30, fill=WHITE, outline=BORDER, width=2)

    c.text(84, 428, "弗雷尔卓德小调口癖", 30, INK, bold=True)
    c.text(996, 435, "即时保存 · 下一条消息生效", 21, BLUE, anchor="rt")
    c.paragraph(84, 482, "让 AI 偶尔在回答里冒出一句不明所以的口癖，也可以在你的输入里悄悄塞一句。概率按每条消息独立抽取；调成 0% 就彻底安静。",
                864, 22, 36, MUTED)
    c.line(84, 566, 996, 566, fill=(229, 238, 247, 255), width=2)

    c.text(84, 587, "AI 回答插入概率", 27, INK, bold=True)
    c.text(84, 627, "一半塞在句子间，一半放在结尾", 21, FAINT)
    slider(c, 665, 607, 238, 0.40)
    c.text(994, 607, "40%", 25, BLUE_DARK, bold=True, anchor="rm")
    c.line(84, 671, 996, 671, fill=(235, 242, 249, 255), width=1)

    c.text(84, 697, "用户输入插入概率", 27, INK, bold=True)
    c.text(84, 737, "模型真正看到的用户消息会被加一句", 21, FAINT)
    slider(c, 665, 717, 238, 0.25)
    c.text(994, 717, "25%", 25, BLUE_DARK, bold=True, anchor="rm")
    c.line(84, 781, 996, 781, fill=(235, 242, 249, 255), width=1)

    c.text(84, 807, "输入长度上限", 27, INK, bold=True)
    c.text(84, 847, "超过这个字数的输入保持原样", 21, FAINT)
    c.rect(838, 812, 124, 46, radius=11, fill=PALE_BLUE, outline=BORDER, width=2)
    c.text(900, 834, "6000", 25, BLUE_DARK, anchor="mm")
    c.text(976, 834, "字符", 23, MUTED, anchor="lm")
    c.line(84, 891, 996, 891, fill=(235, 242, 249, 255), width=1)

    c.text(84, 917, "风格提示", 27, INK, bold=True)
    c.text(84, 957, "让模型也自己找机会说一句；关掉就只靠插件随机插", 21, FAINT)
    toggle(c, 900, 925)
    c.text(998, 942, "开", 24, BLUE_DARK, bold=True, anchor="rm")
    c.line(84, 1010, 996, 1010, fill=(229, 238, 247, 255), width=2)

    c.text(84, 1046, "默认：回答 40% · 输入 25% · 上限 6000 字 · 风格提示开", 20, FAINT)
    c.rect(842, 1034, 154, 46, radius=12, fill=(255, 255, 255, 0), outline=BORDER, width=2)
    c.text(919, 1056, "恢复默认值", 22, MUTED, anchor="mm")

    c.text(62, 1165, "两条概率分开管：可以只给回答加，也可以只给输入加。", 27, INK, bold=True)
    c.text(62, 1212, "中段和结尾各占一半机会；没找到合适的句子就自动改放结尾。", 24, MUTED)
    c.footer("设置界面示意 · 实际排版以 DSH 版本为准")
    c.save("usage-preview.png")


def bilibili_cover() -> None:
    c = Card(1600, 900, top=(216, 237, 255), bottom=(248, 252, 255))
    overlay = Image.new("RGBA", c.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    for cx, cy, radius, fill in [
        (1330, 150, 340, (135, 196, 255, 88)),
        (1470, 820, 270, (255, 196, 140, 82)),
    ]:
        rr = c.px(radius)
        d.ellipse([c.px(cx) - rr, c.px(cy) - rr, c.px(cx) + rr, c.px(cy) + rr], fill=fill)
    c.image = Image.alpha_composite(c.image, overlay.filter(ImageFilter.GaussianBlur(c.px(36))))
    c.draw = ImageDraw.Draw(c.image)

    c.rect(76, 68, 68, 68, radius=21, fill=(211, 238, 255, 255), outline=(126, 187, 233, 255), width=3)
    c.snowflake(110, 102, 21, BLUE_DARK, 4)
    c.pill(162, 75, "DSH 整活小插件", 26, fg=BLUE_DARK, outline=(159, 204, 239, 255), h=52, bold=True)

    c.text(74, 202, "AI 写周报写到一半，", 86, INK, bold=True)
    c.text(74, 324, "突然：", 86, INK, bold=True)
    c.text(74, 456, "冷崩冷崩一冷崩", 118, ORANGE, bold=True)
    c.line(80, 587, 900, 587, fill=(249, 178, 133, 255), width=7)
    c.text(82, 640, "一个会突然冒出弗雷尔卓德口癖的", 39, INK)
    c.text(82, 700, "DeepSeek Harness 插件", 47, BLUE_DARK, bold=True)

    c.pill(82, 792, "回答会中招", 25, fg=ORANGE, bg=ORANGE_SOFT, h=48, bold=True)
    c.pill(332, 792, "你的输入也会", 25, fg=BLUE_DARK, bg=(224, 241, 255, 255), h=48, bold=True)
    c.pill(632, 792, "概率随时调", 25, fg=MUTED, outline=BORDER, h=48, bold=True)

    c.shadow(1156, 322, 386, 356, radius=32, blur=20, alpha=40)
    c.rect(1156, 322, 386, 356, radius=32, fill=WHITE, outline=(219, 235, 249, 255), width=2)
    c.text(1190, 353, "正经回答中……", 31, INK, bold=True)
    c.text(1190, 416, "先看请求有没有返回，", 28, MUTED)
    c.text(1190, 462, "再在取值前判空。", 28, MUTED)
    c.text(1190, 526, "冷崩冷崩一冷崩", 39, ORANGE, bold=True)
    c.text(1190, 606, "……然后接着把 bug 修完。", 23, FAINT)

    c.text(1166, 728, "效果示意", 22, FAINT)
    c.text(1536, 824, "Freljord Mumble", 24, BLUE, bold=True, anchor="rt")
    c.save("bilibili-cover.png")


if __name__ == "__main__":
    preview_reply()
    preview_input()
    preview_usage()
    bilibili_cover()
