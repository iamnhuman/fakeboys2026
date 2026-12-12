"""Extract Telegram Desktop HTML into .work/archive.json, with no third-party packages.

Run python3 tools/archive.py [ChatExport_YYYY-MM-DD]. Each record is one
Telegram message ID, even when part of an album. Keep the time displayed in
the archive, the original signature if present, and all rich-media attachments.
"""
import argparse
import json
import re
from collections import Counter
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
        "meta", "param", "source", "track", "wbr"}
BLOCK = {"blockquote", "p", "h1", "h2", "h3", "li", "pre", "tr", "figcaption", "cite"}


class Element:
    def __init__(self, tag, attrs):
        self.tag = tag
        self.attrs = dict(attrs)
        self.classes = self.attrs.get("class", "").split()
        self.children = []

    def find(self, css_class):
        for child in self.children:
            if isinstance(child, Element):
                if css_class in child.classes:
                    yield child
                yield from child.find(css_class)

    def text(self):
        # Telegram indents block markup, but represents intentional breaks by <br>.
        if self.tag == "br":
            return "\n"
        if self.tag == "button" or "media_wrap" in self.classes:
            return ""
        parts = [child.text() if isinstance(child, Element) else child
                 for child in self.children]
        value = "".join(parts)
        if self.tag in BLOCK:
            return "\n" + value.strip() + "\n"
        if self.tag in {"td", "th"}:
            return value.strip() + " "
        return value

    def label(self, css_class, default=""):
        item = next(self.find(css_class), None)
        return item.text().strip() if item else default


def attachment(wrap):
    link = next(child for child in wrap.children if isinstance(child, Element))
    file = link.attrs.get("href", "")
    if file.startswith("round_video_messages/"):
        media = "round"
    else:
        kinds = {"photo_wrap": "photo", "video_file_wrap": "video", "media_video": "video",
                 "animated_wrap": "gif", "media_audio_file": "audio", "sticker_wrap": "sticker"}
        media = next((kinds[key] for key in link.classes if key in kinds), "other")
    thumb = next((img.attrs["src"] for img in link.children
                  if isinstance(img, Element) and img.tag == "img"), "")
    duration = 0
    clock = link.label("video_duration") or link.label("status")
    if re.fullmatch(r"\d+(:\d{2})+", clock):
        for unit in clock.split(":"):
            duration = duration * 60 + int(unit)
    return dict(media=media, file=file, thumb=thumb, duration=duration)


def parse_message(item):
    timestamp = next(item.find("pull_right")).attrs["title"]
    local = datetime.strptime(timestamp[:19], "%d.%m.%Y %H:%M:%S")
    stars, reactions = 0, []
    for reaction in item.find("reaction"):
        count = int("".join(reaction.label("count", "1").split()))
        if "paid" in reaction.classes:
            stars += count
        else:
            emoji = next(reaction.find("emoji"))
            sticker = next((tag.attrs["href"] for tag in emoji.children
                            if isinstance(tag, Element) and tag.tag == "a"), "")
            reactions.append(dict(emoji=emoji.text().strip(), count=count, sticker=sticker))
    attachments = [attachment(wrap) for wrap in item.find("media_wrap")]
    primary = attachments[0] if attachments else dict(media="text", file="", thumb="", duration=0)
    caption = re.sub(r"\n{3,}", "\n\n", item.label("text"))
    return dict(id=int(item.attrs["id"][7:]), date=local.date().isoformat(),
                time=local.time().isoformat(), author=item.label("signature"),
                text=caption, **primary, stars=stars, reactions=reactions,
                joined="joined" in item.classes, attachments=attachments)


class TelegramParser(HTMLParser):
    """Only keep a message subtree in memory until its closing tag."""
    def __init__(self):
        super().__init__()
        self.stack = []
        self.messages = []

    def handle_starttag(self, tag, attrs):
        node = Element(tag, attrs)
        if self.stack:
            self.stack[-1].children.append(node)
        elif "message" not in node.classes or "default" not in node.classes:
            return
        if tag not in VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        if self.stack and tag not in VOID:
            node = self.stack.pop()
            if node.tag != tag:
                raise ValueError(f"Unexpected closing {tag} at {self.getpos()}")
            if not self.stack:
                self.messages.append(parse_message(node))

    def handle_data(self, data):
        if self.stack:
            if "\n" in data:
                data = re.sub(r"\n[ \t]*$", "", data.lstrip("\n"))
                if not data.strip():
                    return
            self.stack[-1].children.append(data)


def read_export(folder):
    pages = sorted(folder.glob("messages*.html"),
                   key=lambda p: int(p.stem[8:] or "1"))
    if not pages:
        raise FileNotFoundError(f"No Telegram pages in {folder}")
    messages = []
    for page in pages:
        parser = TelegramParser()
        parser.feed(page.read_text(encoding="utf-8"))
        parser.close()
        if parser.stack:
            raise ValueError(f"Unclosed message in {page}")
        messages.extend(parser.messages)
    if not messages or len({m["id"] for m in messages}) != len(messages):
        raise ValueError("Empty archive or duplicate message IDs")
    return messages


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path, nargs="?")
    args = cli.parse_args()
    folder = args.folder or max(ROOT.glob("ChatExport_*"))
    messages = read_export(folder)
    output = ROOT / ".work" / "archive.json"
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(messages, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(messages)} messages from {messages[0]['date']} to {messages[-1]['date']}")
    print("Media:", Counter(a["media"] for m in messages for a in m["attachments"]))
    print("Reactions:", sum(r["count"] for m in messages for r in m["reactions"]))
    print("Paid stars:", sum(m["stars"] for m in messages))
